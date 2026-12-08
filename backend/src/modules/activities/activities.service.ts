import { ActivityStatus, JournalStatus, Prisma, Role } from '@prisma/client';
import { getPrisma } from '../../config/database';
import { AuthenticatedUser, resolveAuthorizedStudentProfile } from '../../utils/accessControl';
import { AppError } from '../../utils/AppError';
import { formatIndonesianDate, getMonthDates, getTodayLocalDate } from '../../utils/dateUtils';
import { syncStudentJournalEntries } from '../journals/journals.service';

export async function listActivities(
  actor: AuthenticatedUser,
  query: {
    date?: string;
    month?: number;
    year?: number;
    projectId?: string;
    studentId?: string;
    page?: number;
    limit?: number;
  }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, query.studentId);
  const prisma = getPrisma();

  let startDate: string | undefined;
  let endDate: string | undefined;
  if (!query.date && (query.month || query.year)) {
    const today = getTodayLocalDate(profile.timezone);
    const [ty, tm] = today.split('-').map(Number);
    const dates = getMonthDates(query.year ?? ty, query.month ?? tm);
    startDate = dates[0];
    endDate = dates[dates.length - 1];
  }

  const where: Prisma.ActivityWhereInput = {
    studentId: profile.id,
    ...(query.date ? { date: query.date } : {}),
    ...(startDate && endDate ? { date: { gte: startDate, lte: endDate } } : {}),
    ...(query.projectId ? { projectId: query.projectId } : {})
  };

  const page = query.page ?? 1;
  const limit = query.limit ?? 30;
  const skip = (page - 1) * limit;

  const [total, items] = await Promise.all([
    prisma.activity.count({ where }),
    prisma.activity.findMany({
      where,
      orderBy: [{ date: 'desc' }, { orderIndex: 'asc' }],
      skip,
      take: limit,
      include: {
        attachments: true,
        project: { select: { id: true, name: true, status: true, workUnit: true } },
        template: { select: { id: true, name: true, category: true } }
      }
    })
  ]);

  return {
    items: items.map((i) => ({
      ...i,
      formattedDate: formatIndonesianDate(i.date, true)
    })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function getActivityById(actor: AuthenticatedUser, activityId: string) {
  const prisma = getPrisma();
  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
    include: {
      attachments: true,
      project: true,
      template: true,
      dailyJournal: { select: { id: true, date: true, status: true } }
    }
  });

  if (!activity) {
    throw new AppError(404, 'ACTIVITY_NOT_FOUND', 'Data aktivitas tidak ditemukan');
  }

  await resolveAuthorizedStudentProfile(actor, activity.studentId);
  return {
    ...activity,
    formattedDate: formatIndonesianDate(activity.date, true)
  };
}

export async function createActivity(
  actor: AuthenticatedUser,
  input: {
    date: string;
    title: string;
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
  },
  studentId?: string
) {
  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL yang dapat menambahkan aktivitas');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    let journal = await tx.dailyJournal.findUnique({
      where: { studentId_date: { studentId: profile.id, date: input.date } }
    });

    if (!journal) {
      journal = await tx.dailyJournal.create({
        data: {
          studentId: profile.id,
          date: input.date,
          status: JournalStatus.DRAFT,
          title: input.title,
          summary: input.rawNote.slice(0, 280),
          workUnit: input.workUnit ?? null
        }
      });
    }

    const count = await tx.activity.count({
      where: { dailyJournalId: journal.id }
    });

    const created = await tx.activity.create({
      data: {
        studentId: profile.id,
        dailyJournalId: journal.id,
        projectId: input.projectId ?? null,
        templateId: input.templateId ?? null,
        date: input.date,
        orderIndex: count,
        title: input.title,
        rawNote: input.rawNote,
        workUnit: input.workUnit ?? null,
        structuredNote: input.structuredNote ?? null,
        agenda: input.agenda ?? Prisma.JsonNull,
        implementation: input.implementation ?? null,
        workResult: input.workResult ?? null,
        additionalNotes: input.additionalNotes ?? null,
        status: input.status ?? ActivityStatus.IN_PROGRESS
      },
      include: { attachments: true, project: true, template: true }
    });

    if (input.attachmentIds && input.attachmentIds.length > 0) {
      await tx.attachment.updateMany({
        where: { id: { in: input.attachmentIds }, studentId: profile.id },
        data: { activityId: created.id }
      });
    }

    await syncStudentJournalEntries(profile.id, tx);
    return created;
  });
}

export async function updateActivity(
  actor: AuthenticatedUser,
  activityId: string,
  input: {
    title?: string;
    rawNote?: string;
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
) {
  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL yang dapat mengubah aktivitas');
  }

  const prisma = getPrisma();
  const existing = await prisma.activity.findUnique({ where: { id: activityId } });
  if (!existing) {
    throw new AppError(404, 'ACTIVITY_NOT_FOUND', 'Data aktivitas tidak ditemukan');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, existing.studentId);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.activity.update({
      where: { id: activityId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.rawNote !== undefined && input.rawNote.trim().length > 0
          ? { rawNote: input.rawNote }
          : {}),
        ...(input.workUnit !== undefined ? { workUnit: input.workUnit } : {}),
        ...(input.structuredNote !== undefined ? { structuredNote: input.structuredNote } : {}),
        ...(input.agenda !== undefined ? { agenda: input.agenda } : {}),
        ...(input.implementation !== undefined ? { implementation: input.implementation } : {}),
        ...(input.workResult !== undefined ? { workResult: input.workResult } : {}),
        ...(input.additionalNotes !== undefined ? { additionalNotes: input.additionalNotes } : {}),
        ...(input.projectId !== undefined ? { projectId: input.projectId } : {}),
        ...(input.templateId !== undefined ? { templateId: input.templateId } : {}),
        ...(input.status !== undefined ? { status: input.status } : {})
      },
      include: { attachments: true, project: true, template: true }
    });

    if (input.attachmentIds && input.attachmentIds.length > 0) {
      await tx.attachment.updateMany({
        where: { id: { in: input.attachmentIds }, studentId: profile.id },
        data: { activityId: updated.id }
      });
    }

    await syncStudentJournalEntries(profile.id, tx);
    return updated;
  });
}

export async function deleteActivity(actor: AuthenticatedUser, activityId: string) {
  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL yang dapat menghapus aktivitas');
  }

  const prisma = getPrisma();
  const existing = await prisma.activity.findUnique({ where: { id: activityId } });
  if (!existing) {
    throw new AppError(404, 'ACTIVITY_NOT_FOUND', 'Data aktivitas tidak ditemukan');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, existing.studentId);

  await prisma.$transaction(async (tx) => {
    await tx.activity.delete({ where: { id: activityId } });
    await syncStudentJournalEntries(profile.id, tx);
  });

  return { deleted: true };
}
