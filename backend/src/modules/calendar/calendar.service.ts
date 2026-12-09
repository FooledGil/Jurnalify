import {
  AttendanceStatus,
  Holiday,
  HolidayType,
  JournalStatus,
  Role
} from '@prisma/client';
import { getPrisma } from '../../config/database';
import {
  AuthenticatedUser,
  resolveAuthorizedStudentProfile,
  StudentProfileWithSchedule
} from '../../utils/accessControl';
import { AppError } from '../../utils/AppError';
import { recordAuditLog } from '../../utils/audit';
import {
  formatIndonesianDate,
  getIndonesianDayName,
  getIndonesianMonthName,
  getIsoWeekday,
  getMonthDates,
  getTodayLocalDate,
  isValidLocalDate
} from '../../utils/dateUtils';

export interface EvaluatedDayStatus {
  date: string;
  formattedDate: string;
  dayName: string;
  isoWeekday: number;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  isWithinPklPeriod: boolean;
  isHoliday: boolean;
  holiday: { id: string; name: string; type: HolidayType } | null;
  isWorkday: boolean;
  scheduleLabel: string;
  attendanceStatus: AttendanceStatus | null;
  attendanceId: string | null;
  journalStatus: JournalStatus;
  journalId: string | null;
  journalTitle: string | null;
  activityCount: number;
  visualIndicator: 'COMPLETED' | 'DRAFT' | 'MISSING' | 'NON_WORKDAY';
}

export function evaluateDateRule(
  date: string,
  todayLocal: string,
  profile: StudentProfileWithSchedule,
  holiday: Holiday | undefined
) {
  const schedule = profile.workSchedule;
  const activeDays = schedule?.activeWorkdays ?? [1, 2, 3, 4, 5];
  const specialWork = new Set(schedule?.specialWorkDates ?? []);
  const customOff = new Set(schedule?.customOffDates ?? []);
  const isoWeekday = getIsoWeekday(date);

  const withinStart = !profile.pklStartDate || date >= profile.pklStartDate;
  const withinEnd = !profile.pklEndDate || date <= profile.pklEndDate;
  const isWithinPklPeriod = withinStart && withinEnd;

  const isHoliday = isWithinPklPeriod && Boolean(holiday);
  const isCustomOff = customOff.has(date);
  const isSpecialWork = specialWork.has(date);

  let isWorkday = false;
  let scheduleLabel = 'Bukan Hari Kerja';

  if (!isWithinPklPeriod) {
    isWorkday = false;
    scheduleLabel =
      profile.pklStartDate && date < profile.pklStartDate
        ? `Sebelum Hari Pertama PKL (${formatIndonesianDate(profile.pklStartDate, false)})`
        : 'Di Luar Periode PKL';
  } else if (isHoliday && !isSpecialWork) {
    isWorkday = false;
    scheduleLabel = `Hari Libur (${holiday!.name})`;
  } else if (isCustomOff) {
    isWorkday = false;
    scheduleLabel = 'Libur Khusus Jadwal PKL';
  } else if (isSpecialWork) {
    isWorkday = true;
    scheduleLabel = 'Jadwal PKL Khusus';
  } else if (activeDays.includes(isoWeekday)) {
    isWorkday = true;
    scheduleLabel = 'Hari Kerja PKL';
  }

  return {
    isoWeekday,
    isToday: date === todayLocal,
    isPast: date < todayLocal,
    isFuture: date > todayLocal,
    isWithinPklPeriod,
    isHoliday,
    isWorkday,
    scheduleLabel
  };
}

export function evaluateSingleDateRules(
  date: string,
  profile: StudentProfileWithSchedule,
  holidayMap: Map<string, Holiday>,
  todayLocal: string
) {
  const holiday = holidayMap.get(date);
  const rule = evaluateDateRule(date, todayLocal, profile, holiday);
  return {
    ...rule,
    dayName: getIndonesianDayName(date),
    holiday: holiday ?? null,
    isScheduledWorkday: rule.isWorkday,
    isEffectiveWorkday: rule.isWorkday
  };
}

export async function loadHolidaysForRange(
  studentId: string,
  startDate: string,
  endDate: string
): Promise<Map<string, Holiday>> {
  const prisma = getPrisma();
  const holidays = await prisma.holiday.findMany({
    where: {
      date: { gte: startDate, lte: endDate },
      OR: [{ studentId: null }, { studentId }]
    },
    orderBy: { createdAt: 'asc' }
  });

  const map = new Map<string, Holiday>();
  for (const h of holidays) {
    if (!map.has(h.date) || h.studentId === studentId) {
      map.set(h.date, h);
    }
  }
  return map;
}

export async function getCalendarMonth(
  actor: AuthenticatedUser,
  params: { year?: number; month?: number; studentId?: string }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, params.studentId);
  const todayLocal = getTodayLocalDate(profile.timezone);
  const [defaultYear, defaultMonth] = todayLocal.split('-').map(Number);

  const year = params.year ?? defaultYear;
  const month = params.month ?? defaultMonth;
  const dates = getMonthDates(year, month);
  const startDate = dates[0];
  const endDate = dates[dates.length - 1];

  const prisma = getPrisma();
  const [holidays, journals, attendances] = await Promise.all([
    prisma.holiday.findMany({
      where: {
        date: { gte: startDate, lte: endDate },
        OR: [{ studentId: null }, { studentId: profile.id }]
      }
    }),
    prisma.dailyJournal.findMany({
      where: {
        studentId: profile.id,
        date: { gte: startDate, lte: endDate }
      },
      include: {
        _count: { select: { activities: true } }
      }
    }),
    prisma.attendance.findMany({
      where: {
        studentId: profile.id,
        date: { gte: startDate, lte: endDate }
      }
    })
  ]);

  const holidayByDate = new Map<string, Holiday>();
  for (const h of holidays) {
    // Student-specific holiday overrides global on same date
    if (!holidayByDate.has(h.date) || h.studentId === profile.id) {
      holidayByDate.set(h.date, h);
    }
  }

  const journalByDate = new Map(journals.map((j) => [j.date, j]));
  const attendanceByDate = new Map(attendances.map((a) => [a.date, a]));

  let completedJournals = 0;
  let draftJournals = 0;
  let missingPastWorkdayJournals = 0;
  let totalWorkdaysInMonth = 0;

  const days: EvaluatedDayStatus[] = dates.map((date) => {
    const holiday = holidayByDate.get(date);
    const rule = evaluateDateRule(date, todayLocal, profile, holiday);
    const journal = journalByDate.get(date);
    const attendance = attendanceByDate.get(date);

    const journalStatus = journal?.status ?? JournalStatus.EMPTY;
    const isCompleted =
      journalStatus === JournalStatus.COMPLETED || journalStatus === JournalStatus.APPROVED;
    const isDraft =
      journalStatus === JournalStatus.DRAFT ||
      journalStatus === JournalStatus.AI_GENERATED ||
      journalStatus === JournalStatus.REVIEW_REQUIRED;

    if (rule.isWorkday) {
      totalWorkdaysInMonth++;
    }
    if (isCompleted) {
      completedJournals++;
    } else if (isDraft) {
      draftJournals++;
    } else if (rule.isWorkday && date < todayLocal) {
      missingPastWorkdayJournals++;
    }

    let visualIndicator: EvaluatedDayStatus['visualIndicator'] = 'NON_WORKDAY';
    if (isCompleted) {
      visualIndicator = 'COMPLETED';
    } else if (isDraft) {
      visualIndicator = 'DRAFT';
    } else if (rule.isWorkday && date <= todayLocal) {
      visualIndicator = date < todayLocal ? 'MISSING' : 'DRAFT';
    } else if (rule.isWorkday) {
      visualIndicator = 'NON_WORKDAY';
    }

    const effectiveAttendance =
      attendance?.status ??
      (rule.isHoliday
        ? AttendanceStatus.HOLIDAY
        : !rule.isWorkday
          ? AttendanceStatus.NON_WORKING_DAY
          : null);

    return {
      date,
      formattedDate: formatIndonesianDate(date, true),
      dayName: getIndonesianDayName(date),
      isoWeekday: rule.isoWeekday,
      isToday: rule.isToday,
      isPast: rule.isPast,
      isFuture: rule.isFuture,
      isWithinPklPeriod: rule.isWithinPklPeriod,
      isHoliday: rule.isHoliday,
      holiday: holiday ? { id: holiday.id, name: holiday.name, type: holiday.type } : null,
      isWorkday: rule.isWorkday,
      scheduleLabel: rule.scheduleLabel,
      attendanceStatus: effectiveAttendance,
      attendanceId: attendance?.id ?? null,
      journalStatus,
      journalId: journal?.id ?? null,
      journalTitle: journal?.title ?? null,
      activityCount: journal?._count.activities ?? 0,
      visualIndicator
    };
  });

  return {
    year,
    month,
    monthName: getIndonesianMonthName(month),
    timezone: profile.timezone,
    todayLocal,
    pklPeriod: {
      startDate: profile.pklStartDate,
      endDate: profile.pklEndDate
    },
    summary: {
      totalWorkdays: totalWorkdaysInMonth,
      completedJournals,
      draftJournals,
      missingPastWorkdayJournals,
      incompleteWorkdays: Math.max(0, totalWorkdaysInMonth - completedJournals)
    },
    days
  };
}

export async function getCalendarDay(
  actor: AuthenticatedUser,
  params: { date?: string; studentId?: string }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, params.studentId);
  const todayLocal = getTodayLocalDate(profile.timezone);
  const targetDate = params.date ?? todayLocal;

  if (!isValidLocalDate(targetDate)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Tanggal kegiatan tidak valid');
  }

  const prisma = getPrisma();
  const [holidays, journal, attendance] = await Promise.all([
    prisma.holiday.findMany({
      where: {
        date: targetDate,
        OR: [{ studentId: null }, { studentId: profile.id }]
      }
    }),
    prisma.dailyJournal.findUnique({
      where: {
        studentId_date: { studentId: profile.id, date: targetDate }
      },
      include: {
        activities: {
          orderBy: { orderIndex: 'asc' },
          include: { attachments: true, project: true }
        }
      }
    }),
    prisma.attendance.findUnique({
      where: {
        studentId_date: { studentId: profile.id, date: targetDate }
      }
    })
  ]);

  const holiday = holidays.find((h) => h.studentId === profile.id) ?? holidays[0];
  const rule = evaluateDateRule(targetDate, todayLocal, profile, holiday);

  return {
    date: targetDate,
    formattedDate: formatIndonesianDate(targetDate, true),
    dayName: getIndonesianDayName(targetDate),
    timezone: profile.timezone,
    todayLocal,
    ...rule,
    holiday: holiday ? { id: holiday.id, name: holiday.name, type: holiday.type } : null,
    attendance: attendance ?? null,
    effectiveAttendanceStatus:
      attendance?.status ??
      (rule.isHoliday
        ? AttendanceStatus.HOLIDAY
        : !rule.isWorkday
          ? AttendanceStatus.NON_WORKING_DAY
          : null),
    journal: journal ?? null,
    journalStatus: journal?.status ?? JournalStatus.EMPTY
  };
}

export async function getWorkdaysConfig(actor: AuthenticatedUser, studentId?: string) {
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  return {
    studentId: profile.id,
    timezone: profile.timezone,
    pklStartDate: profile.pklStartDate,
    pklEndDate: profile.pklEndDate,
    workSchedule: profile.workSchedule ?? {
      activeWorkdays: [1, 2, 3, 4, 5],
      startTime: '08:00',
      endTime: '16:00',
      specialWorkDates: [],
      customOffDates: []
    }
  };
}

export async function updateWorkdaysConfig(
  actor: AuthenticatedUser,
  input: {
    activeWorkdays: number[];
    startTime?: string | null;
    endTime?: string | null;
    specialWorkDates?: string[];
    customOffDates?: string[];
  },
  studentId?: string,
  ipAddress?: string
) {
  if (actor.role === Role.TEACHER) {
    throw new AppError(403, 'FORBIDDEN', 'Guru pembimbing tidak dapat mengubah jadwal kerja PKL');
  }
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();
  const sortedDays = Array.from(new Set(input.activeWorkdays)).sort((a, b) => a - b);

  const schedule = await prisma.workSchedule.upsert({
    where: { studentId: profile.id },
    create: {
      studentId: profile.id,
      activeWorkdays: sortedDays,
      startTime: input.startTime ?? '08:00',
      endTime: input.endTime ?? '16:00',
      specialWorkDates: input.specialWorkDates ?? [],
      customOffDates: input.customOffDates ?? []
    },
    update: {
      activeWorkdays: sortedDays,
      ...(input.startTime !== undefined ? { startTime: input.startTime } : {}),
      ...(input.endTime !== undefined ? { endTime: input.endTime } : {}),
      ...(input.specialWorkDates !== undefined ? { specialWorkDates: input.specialWorkDates } : {}),
      ...(input.customOffDates !== undefined ? { customOffDates: input.customOffDates } : {})
    }
  });

  await recordAuditLog({
    actorId: actor.id,
    targetStudentId: profile.id,
    action: 'WORK_SCHEDULE_UPDATED',
    entityType: 'WorkSchedule',
    entityId: schedule.id,
    afterData: schedule,
    ipAddress
  });

  return schedule;
}

export async function listHolidays(
  actor: AuthenticatedUser,
  params: { year?: number; studentId?: string }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, params.studentId);
  const prisma = getPrisma();

  const whereDate = params.year
    ? { gte: `${params.year}-01-01`, lte: `${params.year}-12-31` }
    : undefined;

  const holidays = await prisma.holiday.findMany({
    where: {
      ...(whereDate ? { date: whereDate } : {}),
      OR: [{ studentId: null }, { studentId: profile.id }]
    },
    orderBy: { date: 'asc' }
  });

  return holidays.map((h) => ({
    ...h,
    formattedDate: formatIndonesianDate(h.date, true)
  }));
}

export async function createHoliday(
  actor: AuthenticatedUser,
  input: {
    date: string;
    name: string;
    type: HolidayType;
    description?: string;
    isGlobal?: boolean;
  },
  studentId?: string
) {
  const prisma = getPrisma();
  if (input.isGlobal && actor.role === Role.ADMIN) {
    return prisma.holiday.create({
      data: {
        studentId: null,
        date: input.date,
        name: input.name,
        type: input.type,
        description: input.description ?? null
      }
    });
  }

  const profile = await resolveAuthorizedStudentProfile(actor, studentId, {
    allowWriteByTeacher: false
  });
  return prisma.holiday.create({
    data: {
      studentId: profile.id,
      date: input.date,
      name: input.name,
      type: input.type,
      description: input.description ?? null
    }
  });
}

export async function deleteHoliday(actor: AuthenticatedUser, holidayId: string) {
  const prisma = getPrisma();
  const holiday = await prisma.holiday.findUnique({ where: { id: holidayId } });
  if (!holiday) {
    throw new AppError(404, 'NOT_FOUND', 'Data hari libur tidak ditemukan');
  }

  if (!holiday.studentId && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hari libur nasional/sekolah hanya dapat dihapus oleh admin');
  }

  if (holiday.studentId) {
    await resolveAuthorizedStudentProfile(actor, holiday.studentId, {
      allowWriteByTeacher: false
    });
  }

  await prisma.holiday.delete({ where: { id: holidayId } });
  return { deleted: true };
}
