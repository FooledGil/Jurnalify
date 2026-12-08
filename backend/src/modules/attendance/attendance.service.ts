import { Attendance, AttendanceStatus, CorrectionStatus, Prisma, Role } from '@prisma/client';
import { getPrisma } from '../../config/database';
import { AuthenticatedUser, resolveAuthorizedStudentProfile } from '../../utils/accessControl';
import { AppError } from '../../utils/AppError';
import { recordAuditLog } from '../../utils/audit';
import {
  enumerateDateRange,
  formatIndonesianDate,
  getMonthDates,
  getTodayLocalDate,
  isValidLocalDate
} from '../../utils/dateUtils';
import { evaluateSingleDateRules, loadHolidaysForRange } from '../calendar/calendar.service';

export async function listAttendanceRecords(
  actor: AuthenticatedUser,
  query: {
    month?: number;
    year?: number;
    startDate?: string;
    endDate?: string;
    status?: AttendanceStatus;
    studentId?: string;
    page?: number;
    limit?: number;
  }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, query.studentId);
  const prisma = getPrisma();

  let startDate = query.startDate;
  let endDate = query.endDate;
  if (!startDate && !endDate && (query.month || query.year)) {
    const today = getTodayLocalDate(profile.timezone);
    const [ty, tm] = today.split('-').map(Number);
    const year = query.year ?? ty;
    const month = query.month ?? tm;
    const monthDates = getMonthDates(year, month);
    startDate = monthDates[0];
    endDate = monthDates[monthDates.length - 1];
  }

  const where: Prisma.AttendanceWhereInput = {
    studentId: profile.id,
    ...(query.status ? { status: query.status } : {}),
    ...(startDate || endDate
      ? {
          date: {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {})
          }
        }
      : {})
  };

  const page = query.page ?? 1;
  const limit = query.limit ?? 31;
  const skip = (page - 1) * limit;

  const [total, items] = await Promise.all([
    prisma.attendance.count({ where }),
    prisma.attendance.findMany({
      where,
      orderBy: { date: 'desc' },
      skip,
      take: limit,
      include: {
        recordedBy: { select: { id: true, name: true, role: true } },
        proofAttachment: true
      }
    })
  ]);

  return {
    items: items.map((item) => ({
      ...item,
      formattedDate: formatIndonesianDate(item.date, true)
    })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function getAttendanceByDate(
  actor: AuthenticatedUser,
  date: string,
  studentId?: string
) {
  if (!isValidLocalDate(date)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Format tanggal kehadiran tidak valid');
  }
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();
  const todayLocal = getTodayLocalDate(profile.timezone);

  const [record, holidayMap] = await Promise.all([
    prisma.attendance.findUnique({
      where: { studentId_date: { studentId: profile.id, date } },
      include: {
        recordedBy: { select: { id: true, name: true, role: true } },
        proofAttachment: true
      }
    }),
    loadHolidaysForRange(profile.id, date, date)
  ]);

  const calendarRule = evaluateSingleDateRules(date, profile, holidayMap, todayLocal);
  const derivedStatus: AttendanceStatus | null = record
    ? record.status
    : calendarRule.isHoliday
      ? AttendanceStatus.HOLIDAY
      : !calendarRule.isEffectiveWorkday
        ? AttendanceStatus.NON_WORKING_DAY
        : null;

  return {
    date,
    formattedDate: formatIndonesianDate(date, true),
    isEffectiveWorkday: calendarRule.isEffectiveWorkday,
    isHoliday: calendarRule.isHoliday,
    holidayName: calendarRule.holiday?.name ?? null,
    record,
    effectiveStatus: derivedStatus
  };
}

export async function createAttendanceRecord(
  actor: AuthenticatedUser,
  input: {
    date: string;
    status: AttendanceStatus;
    notes?: string | null;
    proofAttachmentId?: string | null;
    studentId?: string;
  },
  ipAddress?: string
) {
  const profile = await resolveAuthorizedStudentProfile(actor, input.studentId);
  const prisma = getPrisma();
  const todayLocal = getTodayLocalDate(profile.timezone);

  if (actor.role === Role.STUDENT && input.date > todayLocal) {
    throw new AppError(
      400,
      'FUTURE_DATE_NOT_ALLOWED',
      'Murid tidak dapat mengisi kehadiran untuk tanggal yang belum tiba'
    );
  }

  const existing = await prisma.attendance.findUnique({
    where: { studentId_date: { studentId: profile.id, date: input.date } }
  });

  if (existing) {
    if (actor.role === Role.STUDENT) {
      throw new AppError(
        409,
        'ATTENDANCE_ALREADY_RECORDED',
        'Kehadiran untuk tanggal ini sudah tercatat. Gunakan fitur Pengajuan Koreksi jika terdapat kesalahan.'
      );
    }
    // Authorized supervisor/admin can update existing record via upsert
    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.attendance.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          notes: input.notes ?? existing.notes,
          proofAttachmentId:
            input.proofAttachmentId !== undefined
              ? input.proofAttachmentId
              : existing.proofAttachmentId,
          recordedById: actor.id
        }
      });

      await recordAuditLog(
        {
          actorId: actor.id,
          targetStudentId: profile.id,
          action: 'ATTENDANCE_UPDATED',
          entityType: 'Attendance',
          entityId: res.id,
          beforeData: existing,
          afterData: res,
          ipAddress
        },
        tx
      );
      return res;
    });
    return updated;
  }

  const holidayMap = await loadHolidaysForRange(profile.id, input.date, input.date);
  const rule = evaluateSingleDateRules(input.date, profile, holidayMap, todayLocal);

  let effectiveStatus = input.status;
  if (rule.isHoliday && actor.role === Role.STUDENT) {
    effectiveStatus = AttendanceStatus.HOLIDAY;
  }

  const created = await prisma.$transaction(async (tx) => {
    const res = await tx.attendance.create({
      data: {
        studentId: profile.id,
        date: input.date,
        status: effectiveStatus,
        notes: input.notes ?? null,
        proofAttachmentId: input.proofAttachmentId ?? null,
        recordedById: actor.id
      }
    });

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: profile.id,
        action: 'ATTENDANCE_CREATED',
        entityType: 'Attendance',
        entityId: res.id,
        afterData: res,
        ipAddress
      },
      tx
    );
    return res;
  });

  return created;
}

export async function updateAttendanceRecord(
  actor: AuthenticatedUser,
  attendanceId: string,
  input: {
    status?: AttendanceStatus;
    notes?: string | null;
    proofAttachmentId?: string | null;
  },
  ipAddress?: string
) {
  // Strict RBAC: Students cannot arbitrarily PATCH attendance status directly!
  if (actor.role === Role.STUDENT) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Murid tidak diizinkan mengubah status kehadiran secara langsung. Silakan ajukan koreksi kehadiran.'
    );
  }

  const prisma = getPrisma();
  const existing = await prisma.attendance.findUnique({ where: { id: attendanceId } });
  if (!existing) {
    throw new AppError(404, 'ATTENDANCE_NOT_FOUND', 'Data kehadiran tidak ditemukan');
  }

  // Verify supervisor owns this student
  await resolveAuthorizedStudentProfile(actor, existing.studentId);

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.attendance.update({
      where: { id: attendanceId },
      data: {
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.proofAttachmentId !== undefined
          ? { proofAttachmentId: input.proofAttachmentId }
          : {}),
        recordedById: actor.id
      }
    });

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: existing.studentId,
        action: 'ATTENDANCE_CORRECTED',
        entityType: 'Attendance',
        entityId: res.id,
        beforeData: existing,
        afterData: res,
        ipAddress
      },
      tx
    );
    return res;
  });

  return updated;
}

export async function getAttendanceSummary(
  actor: AuthenticatedUser,
  params: {
    month?: number;
    year?: number;
    startDate?: string;
    endDate?: string;
    studentId?: string;
  }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, params.studentId);
  const todayLocal = getTodayLocalDate(profile.timezone);
  const [ty, tm] = todayLocal.split('-').map(Number);

  let startDate = params.startDate;
  let endDate = params.endDate;
  let year = params.year ?? ty;
  let month = params.month ?? tm;

  if (!startDate || !endDate) {
    const monthDates = getMonthDates(year, month);
    startDate = monthDates[0];
    endDate = monthDates[monthDates.length - 1];
  } else {
    const [sy, sm] = startDate.split('-').map(Number);
    year = sy;
    month = sm;
  }

  const allDates = enumerateDateRange(startDate, endDate);
  const prisma = getPrisma();

  const [holidayMap, attendances] = await Promise.all([
    loadHolidaysForRange(profile.id, startDate, endDate),
    prisma.attendance.findMany({
      where: { studentId: profile.id, date: { gte: startDate, lte: endDate } },
      orderBy: { date: 'asc' }
    })
  ]);

  const attMap = new Map<string, Attendance>(attendances.map((a) => [a.date, a]));

  let present = 0;
  let sick = 0;
  let permitted = 0;
  let absent = 0;
  let holidayCount = 0;
  let nonWorkingDays = 0;
  let totalScheduledWorkdays = 0;
  let elapsedWorkdays = 0;
  let unrecordedElapsedWorkdays = 0;

  const dailyBreakdown = allDates.map((date) => {
    const rule = evaluateSingleDateRules(date, profile, holidayMap, todayLocal);
    const rec = attMap.get(date);

    if (rule.isHoliday) {
      holidayCount++;
    } else if (!rule.isEffectiveWorkday) {
      nonWorkingDays++;
    } else {
      totalScheduledWorkdays++;
      if (!rule.isFuture) {
        elapsedWorkdays++;
      }
    }

    let effectiveStatus: AttendanceStatus | null = null;
    if (rec) {
      effectiveStatus = rec.status;
      if (rec.status === AttendanceStatus.PRESENT) present++;
      else if (rec.status === AttendanceStatus.SICK) sick++;
      else if (rec.status === AttendanceStatus.PERMITTED) permitted++;
      else if (rec.status === AttendanceStatus.ABSENT) absent++;
    } else if (rule.isHoliday) {
      effectiveStatus = AttendanceStatus.HOLIDAY;
    } else if (!rule.isEffectiveWorkday) {
      effectiveStatus = AttendanceStatus.NON_WORKING_DAY;
    } else {
      effectiveStatus = null;
      if (rule.isPast) {
        unrecordedElapsedWorkdays++;
      }
    }

    return {
      date,
      formattedDate: formatIndonesianDate(date, true),
      dayName: rule.dayName,
      isEffectiveWorkday: rule.isEffectiveWorkday,
      isHoliday: rule.isHoliday,
      holidayName: rule.holiday?.name ?? null,
      recorded: Boolean(rec),
      attendanceId: rec?.id ?? null,
      status: rec ? rec.status : effectiveStatus,
      notes: rec?.notes ?? null
    };
  });

  const recordedTotalWorkdays = present + sick + permitted + absent;
  const denominator = Math.max(elapsedWorkdays, recordedTotalWorkdays);
  const attendancePercentage =
    denominator > 0 ? Math.min(100, Math.round((present / denominator) * 100)) : 0;

  return {
    year,
    month,
    startDate,
    endDate,
    present,
    sick,
    permitted,
    absent,
    holiday: holidayCount,
    nonWorkingDay: nonWorkingDays,
    unrecordedElapsedWorkdays,
    recordedTotalWorkdays,
    elapsedWorkdays,
    totalWorkdays: totalScheduledWorkdays,
    attendancePercentage,
    dailyBreakdown
  };
}

export async function listAttendanceCorrections(
  actor: AuthenticatedUser,
  studentId?: string
) {
  const prisma = getPrisma();

  if (actor.role === Role.STUDENT) {
    const profile = await resolveAuthorizedStudentProfile(actor);
    return prisma.attendanceCorrection.findMany({
      where: { studentId: profile.id },
      orderBy: { createdAt: 'desc' },
      include: {
        reviewedBy: { select: { id: true, name: true, role: true } },
        student: { select: { id: true, fullName: true, className: true } }
      }
    });
  }

  if (studentId) {
    const profile = await resolveAuthorizedStudentProfile(actor, studentId);
    return prisma.attendanceCorrection.findMany({
      where: { studentId: profile.id },
      orderBy: { createdAt: 'desc' },
      include: {
        reviewedBy: { select: { id: true, name: true, role: true } },
        student: { select: { id: true, fullName: true, className: true } }
      }
    });
  }

  const studentFilter =
    actor.role === Role.INSTRUCTOR
      ? { instructorUserId: actor.id }
      : actor.role === Role.TEACHER
        ? { teacherUserId: actor.id }
        : {};

  return prisma.attendanceCorrection.findMany({
    where: { student: studentFilter },
    orderBy: { createdAt: 'desc' },
    include: {
      reviewedBy: { select: { id: true, name: true, role: true } },
      student: { select: { id: true, fullName: true, className: true } }
    }
  });
}

export async function submitAttendanceCorrection(
  actor: AuthenticatedUser,
  input: {
    date: string;
    requestedStatus: AttendanceStatus;
    reason: string;
    proofAttachmentId?: string | null;
  }
) {
  if (actor.role !== Role.STUDENT) {
    throw new AppError(403, 'FORBIDDEN', 'Pengajuan koreksi dilakukan oleh peserta PKL');
  }
  const profile = await resolveAuthorizedStudentProfile(actor);
  const prisma = getPrisma();

  const existingAttendance = await prisma.attendance.findUnique({
    where: { studentId_date: { studentId: profile.id, date: input.date } }
  });

  const pendingSameDate = await prisma.attendanceCorrection.findFirst({
    where: {
      studentId: profile.id,
      date: input.date,
      status: CorrectionStatus.PENDING
    }
  });

  if (pendingSameDate) {
    throw new AppError(
      409,
      'CORRECTION_ALREADY_PENDING',
      'Masih ada pengajuan koreksi yang menunggu peninjauan untuk tanggal ini'
    );
  }

  return prisma.attendanceCorrection.create({
    data: {
      studentId: profile.id,
      attendanceId: existingAttendance?.id ?? null,
      date: input.date,
      requestedStatus: input.requestedStatus,
      reason: input.reason,
      proofAttachmentId: input.proofAttachmentId ?? null,
      status: CorrectionStatus.PENDING
    }
  });
}

export async function reviewAttendanceCorrection(
  actor: AuthenticatedUser,
  correctionId: string,
  input: { status: CorrectionStatus; reviewNote?: string | null },
  ipAddress?: string
) {
  if (actor.role === Role.STUDENT) {
    throw new AppError(403, 'FORBIDDEN', 'Murid tidak berwenang menyetujui koreksi kehadiran');
  }

  const prisma = getPrisma();
  const correction = await prisma.attendanceCorrection.findUnique({
    where: { id: correctionId }
  });

  if (!correction) {
    throw new AppError(404, 'CORRECTION_NOT_FOUND', 'Pengajuan koreksi tidak ditemukan');
  }

  await resolveAuthorizedStudentProfile(actor, correction.studentId);

  if (correction.status !== CorrectionStatus.PENDING) {
    throw new AppError(400, 'ALREADY_REVIEWED', 'Pengajuan koreksi ini sudah ditinjau sebelumnya');
  }

  return prisma.$transaction(async (tx) => {
    let attendanceId = correction.attendanceId;

    if (input.status === CorrectionStatus.APPROVED) {
      const upserted = await tx.attendance.upsert({
        where: {
          studentId_date: {
            studentId: correction.studentId,
            date: correction.date
          }
        },
        create: {
          studentId: correction.studentId,
          date: correction.date,
          status: correction.requestedStatus,
          notes: `Koreksi disetujui: ${correction.reason}`,
          proofAttachmentId: correction.proofAttachmentId,
          recordedById: actor.id
        },
        update: {
          status: correction.requestedStatus,
          notes: `Koreksi disetujui: ${correction.reason}`,
          ...(correction.proofAttachmentId
            ? { proofAttachmentId: correction.proofAttachmentId }
            : {}),
          recordedById: actor.id
        }
      });
      attendanceId = upserted.id;
    }

    const updatedCorrection = await tx.attendanceCorrection.update({
      where: { id: correctionId },
      data: {
        status: input.status,
        reviewedById: actor.id,
        reviewNote: input.reviewNote ?? null,
        attendanceId
      }
    });

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: correction.studentId,
        action: `ATTENDANCE_CORRECTION_${input.status}`,
        entityType: 'AttendanceCorrection',
        entityId: correctionId,
        beforeData: correction,
        afterData: updatedCorrection,
        ipAddress
      },
      tx
    );

    return updatedCorrection;
  });
}
