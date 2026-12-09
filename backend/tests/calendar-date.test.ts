import { describe, expect, it } from 'vitest';
import { Holiday, HolidayType, WorkSchedule } from '@prisma/client';
import {
  formatIndonesianDate,
  formatShortSlashDate,
  getIndonesianDayName,
  getIsoWeekday,
  getTodayLocalDate
} from '../src/utils/dateUtils';
import { evaluateDateRule } from '../src/modules/calendar/calendar.service';
import { StudentProfileWithSchedule } from '../src/utils/accessControl';

function buildProfile(overrides: Partial<WorkSchedule> = {}): StudentProfileWithSchedule {
  return {
    id: 'student-1',
    userId: 'user-1',
    instructorUserId: null,
    teacherUserId: null,
    fullName: 'Nadia Putri',
    gender: 'P',
    nisn: '0089123456',
    className: 'XII PPLG 1',
    expertiseProgram: 'RPL',
    birthPlaceDate: null,
    bloodType: null,
    schoolName: 'SMK Nusantara',
    schoolAddress: 'Bandung',
    studentPhone: null,
    parentName: null,
    parentAddress: null,
    parentPhone: null,
    companyName: 'PT Sinar Digital',
    businessField: 'Software',
    companyAddress: 'Bandung',
    companyPhone: '022-12345',
    companyLeaderName: null,
    instructorName: 'Hendra Saputra',
    teacherName: 'Dra. Ratna Sari',
    city: 'Bandung',
    pklStartDate: '2026-10-01',
    pklEndDate: '2026-12-31',
    timezone: 'Asia/Jakarta',
    createdAt: new Date(),
    updatedAt: new Date(),
    workSchedule: {
      id: 'ws-1',
      studentId: 'student-1',
      activeWorkdays: [1, 2, 3, 4, 5],
      startTime: '08:00',
      endTime: '16:00',
      specialWorkDates: [],
      customOffDates: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides
    }
  };
}

describe('Date localization & PKL Work Calendar Rules', () => {
  it('computes local date in Asia/Jakarta without shifting to UTC previous day', () => {
    // 2026-12-07T20:00:00Z is 2026-12-08 03:00 WIB (early morning next day in Jakarta)
    const earlyMorningWib = new Date('2026-12-07T20:00:00Z');
    expect(getTodayLocalDate('Asia/Jakarta', earlyMorningWib)).toBe('2026-12-08');
    // At 2026-12-07T16:59:59Z it is 23:59:59 WIB on Dec 7
    const justBeforeMidnightWib = new Date('2026-12-07T16:59:59Z');
    expect(getTodayLocalDate('Asia/Jakarta', justBeforeMidnightWib)).toBe('2026-12-07');
  });

  it('formats Indonesian dates and day names accurately', () => {
    expect(formatIndonesianDate('2026-12-07', true)).toBe('Senin, 7 Desember 2026');
    expect(formatIndonesianDate('2026-12-08', true)).toBe('Selasa, 8 Desember 2026');
    expect(formatIndonesianDate('2026-12-07', false)).toBe('7 Desember 2026');
    expect(formatShortSlashDate('2026-12-07')).toBe('07/12/26');
    expect(getIndonesianDayName('2026-12-07')).toBe('Senin');
    expect(getIsoWeekday('2026-12-13')).toBe(7); // Minggu
  });

  it('evaluates non-Mon-Fri schedules (Selasa-Sabtu) without assuming Mon-Fri is always workday', () => {
    const tueToSatProfile = buildProfile({ activeWorkdays: [2, 3, 4, 5, 6] });

    // 2026-12-07 is Senin (ISO 1) -> NOT a workday in Tue-Sat schedule!
    const monRule = evaluateDateRule('2026-12-07', '2026-12-08', tueToSatProfile, undefined);
    expect(monRule.isWorkday).toBe(false);

    // 2026-12-12 is Sabtu (ISO 6) -> IS a workday in Tue-Sat schedule!
    const satRule = evaluateDateRule('2026-12-12', '2026-12-08', tueToSatProfile, undefined);
    expect(satRule.isWorkday).toBe(true);
  });

  it('respects holidays, special work dates, custom off dates, and PKL period boundaries', () => {
    const profile = buildProfile({
      specialWorkDates: ['2026-12-12'], // Saturday special shift
      customOffDates: ['2026-12-10'] // Thursday off
    });

    const natal: Holiday = {
      id: 'h-1',
      studentId: null,
      date: '2026-12-25',
      name: 'Hari Raya Natal',
      type: HolidayType.NATIONAL,
      description: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const holidayRule = evaluateDateRule('2026-12-25', '2026-12-08', profile, natal);
    expect(holidayRule.isHoliday).toBe(true);
    expect(holidayRule.isWorkday).toBe(false);

    const specialSat = evaluateDateRule('2026-12-12', '2026-12-08', profile, undefined);
    expect(specialSat.isWorkday).toBe(true);
    expect(specialSat.scheduleLabel).toBe('Jadwal PKL Khusus');

    const customOff = evaluateDateRule('2026-12-10', '2026-12-08', profile, undefined);
    expect(customOff.isWorkday).toBe(false);

    const outOfPeriod = evaluateDateRule('2027-01-05', '2026-12-08', profile, undefined);
    expect(outOfPeriod.isWithinPklPeriod).toBe(false);
    expect(outOfPeriod.isWorkday).toBe(false);
  });

  it('respects mid-month pklStartDate (non-1st day of month) and ignores prior dates', () => {
    const midMonthProfile = {
      ...buildProfile({ activeWorkdays: [2, 3, 4, 5, 6] }),
      pklStartDate: '2026-12-10',
      pklEndDate: '2027-03-31'
    };

    const beforeStart = evaluateDateRule('2026-12-08', '2026-12-15', midMonthProfile, undefined);
    expect(beforeStart.isWithinPklPeriod).toBe(false);
    expect(beforeStart.isWorkday).toBe(false);
    expect(beforeStart.scheduleLabel).toContain('Sebelum Hari Pertama PKL');

    const firstDay = evaluateDateRule('2026-12-10', '2026-12-15', midMonthProfile, undefined);
    expect(firstDay.isWithinPklPeriod).toBe(true);
    expect(firstDay.isWorkday).toBe(true);
  });
});
