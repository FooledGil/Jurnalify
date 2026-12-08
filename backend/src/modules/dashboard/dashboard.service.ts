import { CorrectionStatus, JournalStatus, Role } from '@prisma/client';
import { getPrisma } from '../../config/database';
import { AuthenticatedUser, resolveAuthorizedStudentProfile } from '../../utils/accessControl';
import {
  formatIndonesianDate,
  getIndonesianDayName,
  getIndonesianGreeting,
  getIndonesianMonthName,
  getMonthDates,
  getTodayLocalDate
} from '../../utils/dateUtils';
import { getAttendanceSummary } from '../attendance/attendance.service';
import { EvaluatedDayStatus, getCalendarDay, getCalendarMonth } from '../calendar/calendar.service';
import { computeProfileCompleteness } from '../profile/profile.service';

export async function getDashboardSummary(actor: AuthenticatedUser, studentId?: string) {
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();
  const todayLocal = getTodayLocalDate(profile.timezone);
  const [year, month] = todayLocal.split('-').map(Number);

  const [todayDetail, monthCalendar, attendanceSummary, totalActivitiesRecorded, todayJournal] =
    await Promise.all([
      getCalendarDay(actor, { date: todayLocal, studentId: profile.id }),
      getCalendarMonth(actor, { year, month, studentId: profile.id }),
      getAttendanceSummary(actor, { year, month, studentId: profile.id }),
      prisma.activity.count({ where: { studentId: profile.id } }),
      prisma.dailyJournal.findUnique({
        where: { studentId_date: { studentId: profile.id, date: todayLocal } },
        include: {
          activities: {
            orderBy: { orderIndex: 'asc' },
            include: { attachments: true, project: true, template: true }
          }
        }
      })
    ]);

  const monthDates = getMonthDates(year, month);
  const journalsThisMonth = await prisma.dailyJournal.count({
    where: {
      studentId: profile.id,
      date: { gte: monthDates[0], lte: monthDates[monthDates.length - 1] },
      status: { not: JournalStatus.EMPTY }
    }
  });

  const missingDates = monthCalendar.days
    .filter(
      (d: EvaluatedDayStatus) =>
        d.isWorkday && d.date < todayLocal && d.journalStatus === JournalStatus.EMPTY
    )
    .map((d: EvaluatedDayStatus) => ({ date: d.date, formattedDate: d.formattedDate }));

  const draftDates = monthCalendar.days
    .filter(
      (d: EvaluatedDayStatus) =>
        d.journalStatus === JournalStatus.DRAFT ||
        d.journalStatus === JournalStatus.AI_GENERATED ||
        d.journalStatus === JournalStatus.REVIEW_REQUIRED
    )
    .map((d: EvaluatedDayStatus) => ({
      date: d.date,
      formattedDate: d.formattedDate,
      status: d.journalStatus
    }));

  const todayNeedsJournal =
    todayDetail.isWorkday &&
    (!todayJournal ||
      (todayJournal.status !== JournalStatus.COMPLETED &&
        todayJournal.status !== JournalStatus.APPROVED));

  const pendingJournalsCount =
    missingDates.length + draftDates.length + (todayNeedsJournal && !todayJournal ? 1 : 0);

  let supervisionOverview: {
    totalAssignedStudents: number;
    pendingJournalApprovals: number;
    pendingAttendanceCorrections: number;
  } | null = null;

  if (actor.role !== Role.STUDENT) {
    const studentFilter =
      actor.role === Role.INSTRUCTOR
        ? { instructorUserId: actor.id }
        : actor.role === Role.TEACHER
          ? { teacherUserId: actor.id }
          : {};

    const [totalAssignedStudents, pendingJournalApprovals, pendingAttendanceCorrections] =
      await Promise.all([
        prisma.studentProfile.count({ where: studentFilter }),
        prisma.dailyJournal.count({
          where: {
            student: studentFilter,
            status: { in: [JournalStatus.COMPLETED, JournalStatus.REVIEW_REQUIRED] }
          }
        }),
        prisma.attendanceCorrection.count({
          where: {
            student: studentFilter,
            status: CorrectionStatus.PENDING
          }
        })
      ]);

    supervisionOverview = {
      totalAssignedStudents,
      pendingJournalApprovals,
      pendingAttendanceCorrections
    };
  }

  return {
    studentId: profile.id,
    studentName: profile.fullName,
    greeting: getIndonesianGreeting(profile.timezone),
    todayLocal,
    formattedToday: formatIndonesianDate(todayLocal, true),
    dayName: getIndonesianDayName(todayLocal),
    timezone: profile.timezone,
    scheduleStatus: {
      isWorkday: todayDetail.isWorkday,
      isHoliday: todayDetail.isHoliday,
      holidayName: todayDetail.holiday?.name ?? null,
      isWithinPklPeriod: todayDetail.isWithinPklPeriod,
      scheduleLabel: todayDetail.scheduleLabel,
      workHours: {
        startTime: profile.workSchedule?.startTime ?? '08:00',
        endTime: profile.workSchedule?.endTime ?? '16:00'
      }
    },
    notifications: {
      pendingCount: pendingJournalsCount,
      missingWorkdayCount: missingDates.length,
      draftCount: draftDates.length,
      todayNeedsJournal,
      missingDates: missingDates.slice(0, 10),
      draftDates: draftDates.slice(0, 10),
      hasTodayJournalCompleted:
        todayJournal?.status === JournalStatus.COMPLETED ||
        todayJournal?.status === JournalStatus.APPROVED
    },
    stats: {
      journalsThisMonth,
      pendingJournals: pendingJournalsCount,
      attendancePercentage: attendanceSummary.attendancePercentage,
      totalActivitiesRecorded
    },
    todayJournal: todayJournal
      ? {
          ...todayJournal,
          formattedDate: formatIndonesianDate(todayJournal.date, true)
        }
      : null,
    profileCompleteness: computeProfileCompleteness(profile),
    supervisionOverview
  };
}

export async function getRecentDashboardActivities(
  actor: AuthenticatedUser,
  params: { studentId?: string; limit?: number }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, params.studentId);
  const prisma = getPrisma();
  const take = Math.min(20, Math.max(1, params.limit ?? 6));

  const journals = await prisma.dailyJournal.findMany({
    where: { studentId: profile.id },
    orderBy: { date: 'desc' },
    take,
    include: {
      activities: {
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          title: true,
          rawNote: true,
          workUnit: true,
          status: true,
          project: { select: { id: true, name: true } }
        }
      }
    }
  });

  return journals.map((j) => ({
    id: j.id,
    date: j.date,
    formattedDate: formatIndonesianDate(j.date, true),
    dayName: getIndonesianDayName(j.date),
    title: j.title || j.activities[0]?.title || 'Kegiatan PKL Harian',
    summary:
      j.summary ||
      j.implementation ||
      j.activities[0]?.rawNote ||
      'Belum ada uraian kegiatan',
    workUnit: j.workUnit || j.activities[0]?.workUnit || null,
    status: j.status,
    activityCount: j.activities.length,
    activities: j.activities
  }));
}

export async function getMonthlyReport(
  actor: AuthenticatedUser,
  params: { year?: number; month?: number; studentId?: string }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, params.studentId);
  const todayLocal = getTodayLocalDate(profile.timezone);
  const [ty, tm] = todayLocal.split('-').map(Number);
  const year = params.year ?? ty;
  const month = params.month ?? tm;

  const monthDates = getMonthDates(year, month);
  const startDate = monthDates[0];
  const endDate = monthDates[monthDates.length - 1];
  const prisma = getPrisma();

  const [calendar, attendance, journals, projects] = await Promise.all([
    getCalendarMonth(actor, { year, month, studentId: profile.id }),
    getAttendanceSummary(actor, { year, month, studentId: profile.id }),
    prisma.dailyJournal.findMany({
      where: {
        studentId: profile.id,
        date: { gte: startDate, lte: endDate }
      },
      orderBy: { date: 'asc' },
      include: { activities: true }
    }),
    prisma.project.findMany({
      where: { studentId: profile.id },
      include: {
        _count: { select: { activities: true } }
      }
    })
  ]);

  const byStatus: Record<JournalStatus, number> = {
    EMPTY: calendar.summary.missingPastWorkdayJournals,
    DRAFT: 0,
    AI_GENERATED: 0,
    REVIEW_REQUIRED: 0,
    COMPLETED: 0,
    APPROVED: 0
  };

  for (const j of journals) {
    byStatus[j.status] = (byStatus[j.status] ?? 0) + 1;
  }

  return {
    year,
    month,
    monthName: getIndonesianMonthName(month),
    periodLabel: `${getIndonesianMonthName(month)} ${year}`,
    journalSummary: {
      totalWorkdays: calendar.summary.totalWorkdays,
      totalRecordedJournals: journals.length,
      completedOrApproved: byStatus.COMPLETED + byStatus.APPROVED,
      byStatus
    },
    attendanceSummary: {
      present: attendance.present,
      sick: attendance.sick,
      permitted: attendance.permitted,
      absent: attendance.absent,
      totalWorkdays: attendance.totalWorkdays,
      attendancePercentage: attendance.attendancePercentage
    },
    projects: projects.map((p: (typeof projects)[number]) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      totalActivities: p._count.activities
    }))
  };
}

export async function getJournalCompletenessReport(
  actor: AuthenticatedUser,
  params: { year?: number; month?: number; studentId?: string }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, params.studentId);
  const todayLocal = getTodayLocalDate(profile.timezone);
  const [ty, tm] = todayLocal.split('-').map(Number);
  const year = params.year ?? ty;
  const month = params.month ?? tm;

  const calendar = await getCalendarMonth(actor, { year, month, studentId: profile.id });
  const elapsedWorkdays = calendar.days.filter((d) => d.isWorkday && !d.isFuture);
  const completedOnWorkdays = elapsedWorkdays.filter(
    (d) => d.journalStatus === JournalStatus.COMPLETED || d.journalStatus === JournalStatus.APPROVED
  );

  const completenessPercentage =
    elapsedWorkdays.length > 0
      ? Math.round((completedOnWorkdays.length / elapsedWorkdays.length) * 100)
      : 100;

  return {
    year,
    month,
    monthName: getIndonesianMonthName(month),
    totalElapsedWorkdays: elapsedWorkdays.length,
    completedWorkdays: completedOnWorkdays.length,
    completenessPercentage,
    profileCompleteness: computeProfileCompleteness(profile),
    workdayAudit: elapsedWorkdays.map((d) => ({
      date: d.date,
      formattedDate: d.formattedDate,
      journalStatus: d.journalStatus,
      attendanceStatus: d.attendanceStatus,
      isComplete:
        d.journalStatus === JournalStatus.COMPLETED || d.journalStatus === JournalStatus.APPROVED
    }))
  };
}
