import { ActivityStatus, JournalStatus, Prisma, Role } from '@prisma/client';
import { getPrisma } from '../../config/database';
import { AuthenticatedUser, resolveAuthorizedStudentProfile } from '../../utils/accessControl';
import { AppError } from '../../utils/AppError';
import { recordAuditLog } from '../../utils/audit';
import {
  formatIndonesianDate,
  getIndonesianDayName,
  getMonthDates,
  getTodayLocalDate,
  isValidLocalDate
} from '../../utils/dateUtils';
import { evaluateDateRule } from '../calendar/calendar.service';

const journalInclude = {
  activities: {
    orderBy: { orderIndex: 'asc' as const },
    include: {
      attachments: true,
      project: { select: { id: true, name: true, status: true, workUnit: true } },
      template: { select: { id: true, name: true, category: true } }
    }
  },
  journalEntry: true,
  approvedBy: { select: { id: true, name: true, role: true } },
  revisions: {
    orderBy: { createdAt: 'desc' as const },
    take: 10,
    include: {
      revisedBy: { select: { id: true, name: true, role: true } }
    }
  }
};

/**
 * Recomputes official Form-4 `JournalEntry` sequence numbers chronologically for a student
 * whenever journals are completed, approved, revised, or deleted.
 */
export async function syncStudentJournalEntries(
  studentId: string,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const db = tx ?? getPrisma();
  const journals = await db.dailyJournal.findMany({
    where: {
      studentId,
      status: {
        in: [
          JournalStatus.DRAFT,
          JournalStatus.AI_GENERATED,
          JournalStatus.REVIEW_REQUIRED,
          JournalStatus.COMPLETED,
          JournalStatus.APPROVED
        ]
      }
    },
    orderBy: { date: 'asc' },
    include: {
      activities: { orderBy: { orderIndex: 'asc' } }
    }
  });

  const activeJournalIds = new Set(journals.map((j) => j.id));
  await db.journalEntry.deleteMany({
    where: {
      studentId,
      dailyJournalId: { notIn: Array.from(activeJournalIds) }
    }
  });

  let seq = 1;
  for (const j of journals) {
    const dayName = getIndonesianDayName(j.date);
    const baseUnit =
      j.workUnit?.trim() ||
      Array.from(
        new Set(
          j.activities
            .map((a) => a.workUnit || a.title)
            .filter((v): v is string => Boolean(v && v.trim()))
        )
      ).join('; ');
    const titleStr = j.title?.trim();
    const combinedUnit =
      baseUnit && titleStr && baseUnit.toLowerCase() !== titleStr.toLowerCase()
        ? `${baseUnit} — ${titleStr}`
        : baseUnit || titleStr || 'Kegiatan PKL';

    const combinedActivityText =
      j.implementation ||
      j.journalNotes ||
      j.activities
        .map((a) => a.structuredNote || a.implementation || a.rawNote)
        .filter(Boolean)
        .join('\n');

    const validationStatus =
      j.status === JournalStatus.APPROVED
        ? 'APPROVED'
        : j.status === JournalStatus.COMPLETED
          ? 'VALIDATED'
          : 'DRAFT';

    await db.journalEntry.upsert({
      where: { dailyJournalId: j.id },
      create: {
        studentId,
        dailyJournalId: j.id,
        sequenceNumber: seq,
        dayName,
        date: j.date,
        workUnit: combinedUnit,
        activityNote: combinedActivityText || '-',
        instructorComment: j.instructorNote ?? null,
        validationStatus
      },
      update: {
        sequenceNumber: seq,
        dayName,
        date: j.date,
        workUnit: combinedUnit,
        activityNote: combinedActivityText || '-',
        instructorComment: j.instructorNote ?? null,
        validationStatus
      }
    });
    seq++;
  }
}

export async function listDailyJournals(
  actor: AuthenticatedUser,
  query: {
    month?: number;
    year?: number;
    startDate?: string;
    endDate?: string;
    status?: JournalStatus;
    projectId?: string;
    search?: string;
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

  const where: Prisma.DailyJournalWhereInput = {
    studentId: profile.id,
    ...(query.status ? { status: query.status } : {}),
    ...(startDate || endDate
      ? {
          date: {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {})
          }
        }
      : {}),
    ...(query.projectId
      ? {
          activities: {
            some: { projectId: query.projectId }
          }
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { implementation: { contains: query.search, mode: 'insensitive' } },
            { workUnit: { contains: query.search, mode: 'insensitive' } },
            {
              activities: {
                some: {
                  OR: [
                    { rawNote: { contains: query.search, mode: 'insensitive' } },
                    { title: { contains: query.search, mode: 'insensitive' } }
                  ]
                }
              }
            }
          ]
        }
      : {})
  };

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const [total, items] = await Promise.all([
    prisma.dailyJournal.count({ where }),
    prisma.dailyJournal.findMany({
      where,
      orderBy: { date: 'desc' },
      skip,
      take: limit,
      include: journalInclude
    })
  ]);

  return {
    items: items.map((item) => ({
      ...item,
      formattedDate: formatIndonesianDate(item.date, true),
      dayName: getIndonesianDayName(item.date)
    })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function getJournalById(actor: AuthenticatedUser, journalId: string) {
  const prisma = getPrisma();
  const journal = await prisma.dailyJournal.findUnique({
    where: { id: journalId },
    include: journalInclude
  });

  if (!journal) {
    throw new AppError(404, 'JOURNAL_NOT_FOUND', 'Jurnal harian tidak ditemukan');
  }

  await resolveAuthorizedStudentProfile(actor, journal.studentId);

  return {
    ...journal,
    formattedDate: formatIndonesianDate(journal.date, true),
    dayName: getIndonesianDayName(journal.date)
  };
}

export async function getJournalByDate(
  actor: AuthenticatedUser,
  date: string,
  studentId?: string
) {
  if (!isValidLocalDate(date)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Tanggal jurnal tidak valid (gunakan YYYY-MM-DD)');
  }
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();
  const todayLocal = getTodayLocalDate(profile.timezone);

  const [journal, holidays] = await Promise.all([
    prisma.dailyJournal.findUnique({
      where: { studentId_date: { studentId: profile.id, date } },
      include: journalInclude
    }),
    prisma.holiday.findMany({
      where: {
        date,
        OR: [{ studentId: null }, { studentId: profile.id }]
      }
    })
  ]);

  const holiday = holidays.find((h) => h.studentId === profile.id) ?? holidays[0];
  const calendarRule = evaluateDateRule(date, todayLocal, profile, holiday);
  const dayName = getIndonesianDayName(date);

  return {
    date,
    formattedDate: formatIndonesianDate(date, true),
    dayName,
    calendar: {
      isToday: calendarRule.isToday,
      isPast: calendarRule.isPast,
      isFuture: calendarRule.isFuture,
      isWithinPklPeriod: calendarRule.isWithinPklPeriod,
      isScheduledWorkday: calendarRule.isWorkday,
      isHoliday: calendarRule.isHoliday,
      holidayName: holiday?.name ?? null,
      isEffectiveWorkday: calendarRule.isWorkday,
      scheduleLabel: calendarRule.scheduleLabel
    },
    journal: journal
      ? {
          ...journal,
          formattedDate: formatIndonesianDate(journal.date, true),
          dayName
        }
      : null
  };
}

interface ActivityPayload {
  id?: string;
  title?: string;
  rawNote: string;
  workUnit?: string | null;
  structuredNote?: string | null;
  agenda?: string[];
  implementation?: string | null;
  workResult?: string | null;
  additionalNotes?: string | null;
  projectId?: string | null;
  templateId?: string | null;
  attachmentIds?: string[];
  status?: ActivityStatus;
}

export async function createDailyJournal(
  actor: AuthenticatedUser,
  input: {
    date: string;
    status?: JournalStatus;
    title?: string | null;
    summary?: string | null;
    workUnit?: string | null;
    agenda?: string[];
    implementation?: string | null;
    workResult?: string | null;
    journalNotes?: string | null;
    missingInformation?: string[];
    activities: ActivityPayload[];
  },
  studentId?: string,
  ipAddress?: string
) {
  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL yang dapat membuat jurnal harian');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();

  // Check duplicate date strictly
  const existing = await prisma.dailyJournal.findUnique({
    where: { studentId_date: { studentId: profile.id, date: input.date } }
  });

  if (existing) {
    throw new AppError(
      409,
      'DUPLICATE_JOURNAL_DATE',
      `Jurnal untuk tanggal ${formatIndonesianDate(input.date, true)} sudah ada. Silakan lanjutkan atau edit jurnal yang tersimpan.`
    );
  }

  // Never allow direct creation in COMPLETED or APPROVED status before user review
  const safeStatus =
    input.status === JournalStatus.AI_GENERATED || input.status === JournalStatus.REVIEW_REQUIRED
      ? input.status
      : JournalStatus.DRAFT;

  const derivedTitle =
    input.title?.trim() ||
    input.activities[0]?.title?.trim() ||
    input.activities[0]?.rawNote.trim().slice(0, 80) ||
    'Kegiatan PKL Harian';

  const derivedSummary =
    input.summary?.trim() ||
    input.implementation?.trim() ||
    input.activities.map((a) => a.rawNote.trim()).join(' | ').slice(0, 300);

  const created = await prisma.$transaction(async (tx) => {
    const journal = await tx.dailyJournal.create({
      data: {
        studentId: profile.id,
        date: input.date,
        status: safeStatus,
        title: derivedTitle,
        summary: derivedSummary,
        workUnit: input.workUnit ?? input.activities[0]?.workUnit ?? null,
        agenda: input.agenda ?? Prisma.JsonNull,
        implementation: input.implementation ?? null,
        workResult: input.workResult ?? input.activities[0]?.workResult ?? null,
        journalNotes: input.journalNotes ?? null,
        missingInformation: input.missingInformation ?? Prisma.JsonNull
      }
    });

    for (let idx = 0; idx < input.activities.length; idx++) {
      const act = input.activities[idx];
      const createdAct = await tx.activity.create({
        data: {
          studentId: profile.id,
          dailyJournalId: journal.id,
          projectId: act.projectId ?? null,
          templateId: act.templateId ?? null,
          date: input.date,
          orderIndex: idx,
          title: act.title?.trim() || derivedTitle,
          rawNote: act.rawNote,
          workUnit: act.workUnit ?? input.workUnit ?? null,
          structuredNote: act.structuredNote ?? null,
          agenda: act.agenda ?? Prisma.JsonNull,
          implementation: act.implementation ?? null,
          workResult: act.workResult ?? null,
          additionalNotes: act.additionalNotes ?? null,
          status: act.status ?? ActivityStatus.IN_PROGRESS
        }
      });

      if (act.attachmentIds && act.attachmentIds.length > 0) {
        await tx.attachment.updateMany({
          where: {
            id: { in: act.attachmentIds },
            studentId: profile.id
          },
          data: { activityId: createdAct.id }
        });
      }
    }

    await syncStudentJournalEntries(profile.id, tx);

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: profile.id,
        action: 'JOURNAL_CREATED',
        entityType: 'DailyJournal',
        entityId: journal.id,
        afterData: { id: journal.id, date: journal.date, status: journal.status },
        ipAddress
      },
      tx
    );

    return tx.dailyJournal.findUniqueOrThrow({
      where: { id: journal.id },
      include: journalInclude
    });
  });

  return {
    ...created,
    formattedDate: formatIndonesianDate(created.date, true),
    dayName: getIndonesianDayName(created.date)
  };
}

export async function updateDailyJournal(
  actor: AuthenticatedUser,
  journalId: string,
  input: {
    status?: JournalStatus;
    title?: string | null;
    summary?: string | null;
    workUnit?: string | null;
    agenda?: string[];
    implementation?: string | null;
    workResult?: string | null;
    journalNotes?: string | null;
    missingInformation?: string[];
    activities?: ActivityPayload[];
  },
  ipAddress?: string
) {
  const prisma = getPrisma();
  const existing = await prisma.dailyJournal.findUnique({
    where: { id: journalId },
    include: { activities: { orderBy: { orderIndex: 'asc' } } }
  });

  if (!existing) {
    throw new AppError(404, 'JOURNAL_NOT_FOUND', 'Jurnal harian tidak ditemukan');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, existing.studentId);

  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL yang dapat mengubah isi jurnal');
  }

  const updated = await prisma.$transaction(async (tx) => {
    // If journal was APPROVED and student edits it directly, record a revision and transition to REVIEW_REQUIRED
    let nextStatus = input.status ?? existing.status;
    let incrementRevision = false;
    if (existing.status === JournalStatus.APPROVED) {
      nextStatus = JournalStatus.REVIEW_REQUIRED;
      incrementRevision = true;
      await tx.journalRevision.create({
        data: {
          dailyJournalId: existing.id,
          revisedById: actor.id,
          previousStatus: existing.status,
          newStatus: nextStatus,
          reason: 'Perubahan isi jurnal setelah persetujuan',
          snapshot: existing as unknown as Prisma.InputJsonValue
        }
      });
    }

    if (input.activities && input.activities.length > 0) {
      const existingById = new Map(existing.activities.map((a) => [a.id, a]));
      const keptIds: string[] = [];

      for (let idx = 0; idx < input.activities.length; idx++) {
        const act = input.activities[idx];
        const prevAct = act.id ? existingById.get(act.id) : undefined;

        if (prevAct) {
          keptIds.push(prevAct.id);
          // Always preserve rawNote unless user explicitly modified rawNote to a non-empty string
          const preservedRawNote = act.rawNote.trim() ? act.rawNote : prevAct.rawNote;
          await tx.activity.update({
            where: { id: prevAct.id },
            data: {
              orderIndex: idx,
              title: act.title?.trim() || prevAct.title,
              rawNote: preservedRawNote,
              ...(act.workUnit !== undefined ? { workUnit: act.workUnit } : {}),
              ...(act.structuredNote !== undefined ? { structuredNote: act.structuredNote } : {}),
              ...(act.agenda !== undefined ? { agenda: act.agenda } : {}),
              ...(act.implementation !== undefined ? { implementation: act.implementation } : {}),
              ...(act.workResult !== undefined ? { workResult: act.workResult } : {}),
              ...(act.additionalNotes !== undefined
                ? { additionalNotes: act.additionalNotes }
                : {}),
              ...(act.projectId !== undefined ? { projectId: act.projectId } : {}),
              ...(act.templateId !== undefined ? { templateId: act.templateId } : {}),
              ...(act.status !== undefined ? { status: act.status } : {})
            }
          });

          if (act.attachmentIds && act.attachmentIds.length > 0) {
            await tx.attachment.updateMany({
              where: { id: { in: act.attachmentIds }, studentId: profile.id },
              data: { activityId: prevAct.id }
            });
          }
        } else {
          const createdAct = await tx.activity.create({
            data: {
              studentId: profile.id,
              dailyJournalId: existing.id,
              projectId: act.projectId ?? null,
              templateId: act.templateId ?? null,
              date: existing.date,
              orderIndex: idx,
              title: act.title?.trim() || input.title?.trim() || existing.title || 'Kegiatan PKL',
              rawNote: act.rawNote,
              workUnit: act.workUnit ?? input.workUnit ?? existing.workUnit ?? null,
              structuredNote: act.structuredNote ?? null,
              agenda: act.agenda ?? Prisma.JsonNull,
              implementation: act.implementation ?? null,
              workResult: act.workResult ?? null,
              additionalNotes: act.additionalNotes ?? null,
              status: act.status ?? ActivityStatus.IN_PROGRESS
            }
          });
          keptIds.push(createdAct.id);

          if (act.attachmentIds && act.attachmentIds.length > 0) {
            await tx.attachment.updateMany({
              where: { id: { in: act.attachmentIds }, studentId: profile.id },
              data: { activityId: createdAct.id }
            });
          }
        }
      }

      await tx.activity.deleteMany({
        where: {
          dailyJournalId: existing.id,
          id: { notIn: keptIds }
        }
      });
    }

    const derivedSummary =
      input.summary !== undefined
        ? input.summary
        : input.implementation
          ? input.implementation.slice(0, 300)
          : existing.summary;

    await tx.dailyJournal.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(derivedSummary !== undefined ? { summary: derivedSummary } : {}),
        ...(input.workUnit !== undefined ? { workUnit: input.workUnit } : {}),
        ...(input.agenda !== undefined ? { agenda: input.agenda } : {}),
        ...(input.implementation !== undefined ? { implementation: input.implementation } : {}),
        ...(input.workResult !== undefined ? { workResult: input.workResult } : {}),
        ...(input.journalNotes !== undefined ? { journalNotes: input.journalNotes } : {}),
        ...(input.missingInformation !== undefined
          ? { missingInformation: input.missingInformation }
          : {}),
        ...(incrementRevision ? { revisionCount: { increment: 1 } } : {})
      }
    });

    await syncStudentJournalEntries(profile.id, tx);

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: profile.id,
        action: 'JOURNAL_UPDATED',
        entityType: 'DailyJournal',
        entityId: existing.id,
        afterData: { id: existing.id, status: nextStatus },
        ipAddress
      },
      tx
    );

    return tx.dailyJournal.findUniqueOrThrow({
      where: { id: existing.id },
      include: journalInclude
    });
  });

  return {
    ...updated,
    formattedDate: formatIndonesianDate(updated.date, true),
    dayName: getIndonesianDayName(updated.date)
  };
}

export async function deleteDailyJournal(
  actor: AuthenticatedUser,
  journalId: string,
  ipAddress?: string
) {
  const prisma = getPrisma();
  const existing = await prisma.dailyJournal.findUnique({ where: { id: journalId } });
  if (!existing) {
    throw new AppError(404, 'JOURNAL_NOT_FOUND', 'Jurnal harian tidak ditemukan');
  }

  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL atau admin yang dapat menghapus jurnal');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, existing.studentId);

  await prisma.$transaction(async (tx) => {
    await tx.dailyJournal.delete({ where: { id: journalId } });
    await syncStudentJournalEntries(profile.id, tx);
    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: profile.id,
        action: 'JOURNAL_DELETED',
        entityType: 'DailyJournal',
        entityId: journalId,
        beforeData: existing,
        ipAddress
      },
      tx
    );
  });

  return { deleted: true };
}

export async function completeDailyJournal(
  actor: AuthenticatedUser,
  journalId: string,
  ipAddress?: string
) {
  const prisma = getPrisma();
  const existing = await prisma.dailyJournal.findUnique({
    where: { id: journalId },
    include: { activities: true }
  });

  if (!existing) {
    throw new AppError(404, 'JOURNAL_NOT_FOUND', 'Jurnal harian tidak ditemukan');
  }

  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Konfirmasi selesai jurnal dilakukan oleh peserta PKL');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, existing.studentId);

  if (existing.activities.length === 0) {
    throw new AppError(
      400,
      'EMPTY_JOURNAL_ACTIVITIES',
      'Jurnal belum memiliki catatan aktivitas untuk diselesaikan'
    );
  }

  const completed = await prisma.$transaction(async (tx) => {
    await tx.dailyJournal.update({
      where: { id: journalId },
      data: {
        status: JournalStatus.COMPLETED,
        implementation:
          existing.implementation ||
          existing.activities.map((a) => a.structuredNote || a.rawNote).join('\n'),
        workUnit:
          existing.workUnit ||
          existing.activities.find((a) => a.workUnit)?.workUnit ||
          'Kegiatan PKL'
      }
    });

    await tx.activity.updateMany({
      where: { dailyJournalId: journalId },
      data: { status: ActivityStatus.COMPLETED }
    });

    await syncStudentJournalEntries(profile.id, tx);

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: profile.id,
        action: 'JOURNAL_COMPLETED',
        entityType: 'DailyJournal',
        entityId: journalId,
        beforeData: { status: existing.status },
        afterData: { status: JournalStatus.COMPLETED },
        ipAddress
      },
      tx
    );

    return tx.dailyJournal.findUniqueOrThrow({
      where: { id: journalId },
      include: journalInclude
    });
  });

  return {
    ...completed,
    formattedDate: formatIndonesianDate(completed.date, true),
    dayName: getIndonesianDayName(completed.date)
  };
}

export async function approveDailyJournal(
  actor: AuthenticatedUser,
  journalId: string,
  input: { instructorNote?: string | null },
  ipAddress?: string
) {
  if (actor.role === Role.STUDENT) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Murid tidak memiliki wewenang untuk menyetujui jurnal'
    );
  }

  const prisma = getPrisma();
  const existing = await prisma.dailyJournal.findUnique({ where: { id: journalId } });
  if (!existing) {
    throw new AppError(404, 'JOURNAL_NOT_FOUND', 'Jurnal harian tidak ditemukan');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, existing.studentId);

  if (
    existing.status !== JournalStatus.COMPLETED &&
    existing.status !== JournalStatus.REVIEW_REQUIRED &&
    existing.status !== JournalStatus.APPROVED
  ) {
    throw new AppError(
      400,
      'JOURNAL_NOT_READY_FOR_APPROVAL',
      'Jurnal harus diselesaikan terlebih dahulu oleh murid sebelum disetujui'
    );
  }

  const approved = await prisma.$transaction(async (tx) => {
    await tx.dailyJournal.update({
      where: { id: journalId },
      data: {
        status: JournalStatus.APPROVED,
        approvedById: actor.id,
        approvedAt: new Date(),
        ...(input.instructorNote !== undefined ? { instructorNote: input.instructorNote } : {})
      }
    });

    await syncStudentJournalEntries(profile.id, tx);

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: profile.id,
        action: 'JOURNAL_APPROVED',
        entityType: 'DailyJournal',
        entityId: journalId,
        beforeData: { status: existing.status },
        afterData: { status: JournalStatus.APPROVED, instructorNote: input.instructorNote },
        ipAddress
      },
      tx
    );

    return tx.dailyJournal.findUniqueOrThrow({
      where: { id: journalId },
      include: journalInclude
    });
  });

  return {
    ...approved,
    formattedDate: formatIndonesianDate(approved.date, true),
    dayName: getIndonesianDayName(approved.date)
  };
}

export async function reviseDailyJournal(
  actor: AuthenticatedUser,
  journalId: string,
  input: { reason?: string; targetStatus?: JournalStatus },
  ipAddress?: string
) {
  const prisma = getPrisma();
  const existing = await prisma.dailyJournal.findUnique({
    where: { id: journalId },
    include: { activities: true }
  });
  if (!existing) {
    throw new AppError(404, 'JOURNAL_NOT_FOUND', 'Jurnal harian tidak ditemukan');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, existing.studentId);
  const nextStatus = input.targetStatus ?? JournalStatus.REVIEW_REQUIRED;

  const revised = await prisma.$transaction(async (tx) => {
    await tx.journalRevision.create({
      data: {
        dailyJournalId: existing.id,
        revisedById: actor.id,
        previousStatus: existing.status,
        newStatus: nextStatus,
        reason: input.reason ?? 'Revisi jurnal dibuka kembali',
        snapshot: existing as unknown as Prisma.InputJsonValue
      }
    });

    await tx.dailyJournal.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        revisionCount: { increment: 1 }
      }
    });

    await syncStudentJournalEntries(profile.id, tx);

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: profile.id,
        action: 'JOURNAL_REVISED',
        entityType: 'DailyJournal',
        entityId: existing.id,
        beforeData: { status: existing.status },
        afterData: { status: nextStatus, reason: input.reason },
        ipAddress
      },
      tx
    );

    return tx.dailyJournal.findUniqueOrThrow({
      where: { id: existing.id },
      include: journalInclude
    });
  });

  return {
    ...revised,
    formattedDate: formatIndonesianDate(revised.date, true),
    dayName: getIndonesianDayName(revised.date)
  };
}
