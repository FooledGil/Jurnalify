import { ActivityNoteStatus, Role } from '@prisma/client';
import { getPrisma } from '../../config/database';
import { AuthenticatedUser, resolveAuthorizedStudentProfile } from '../../utils/accessControl';
import { AppError } from '../../utils/AppError';
import { recordAuditLog } from '../../utils/audit';
import { formatIndonesianDate, getTodayLocalDate } from '../../utils/dateUtils';

const activityNoteInclude = {
  attachments: true,
  instructor: { select: { id: true, name: true, role: true } },
  activityLinks: {
    include: {
      activity: {
        include: {
          attachments: true,
          project: { select: { id: true, name: true } }
        }
      }
    }
  }
};

export async function listActivityNotes(
  actor: AuthenticatedUser,
  params: { studentId?: string; month?: number; year?: number }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, params.studentId);
  const prisma = getPrisma();

  const items = await prisma.activityNote.findMany({
    where: { studentId: profile.id },
    orderBy: { date: 'desc' },
    include: activityNoteInclude
  });

  return items.map((n) => ({
    ...n,
    formattedDate: formatIndonesianDate(n.date, true),
    linkedActivities: n.activityLinks.map((l) => l.activity)
  }));
}

export async function getActivityNoteById(actor: AuthenticatedUser, noteId: string) {
  const prisma = getPrisma();
  const note = await prisma.activityNote.findUnique({
    where: { id: noteId },
    include: activityNoteInclude
  });
  if (!note) {
    throw new AppError(404, 'ACTIVITY_NOTE_NOT_FOUND', 'Catatan kegiatan tidak ditemukan');
  }

  await resolveAuthorizedStudentProfile(actor, note.studentId);
  return {
    ...note,
    formattedDate: formatIndonesianDate(note.date, true),
    linkedActivities: note.activityLinks.map((l) => l.activity)
  };
}

export async function createActivityNote(
  actor: AuthenticatedUser,
  input: {
    date?: string;
    activityIds?: string[];
    activityName?: string;
    agenda?: string;
    implementation?: string;
    workProcess?: string;
    workResult?: string | null;
    instructorNote?: string | null;
    attachmentIds?: string[];
    status?: ActivityNoteStatus;
  },
  studentId?: string,
  ipAddress?: string
) {
  // Students cannot supply or forge instructorNote!
  if (
    actor.role === Role.STUDENT &&
    input.instructorNote !== undefined &&
    input.instructorNote !== null &&
    input.instructorNote.trim().length > 0
  ) {
    throw new AppError(
      403,
      'FORBIDDEN_INSTRUCTOR_NOTE',
      'Murid tidak boleh membuat atau menyetujui catatan instruktur atas nama instruktur'
    );
  }

  if (actor.role === Role.TEACHER) {
    throw new AppError(403, 'FORBIDDEN', 'Guru pembimbing tidak membuat catatan kegiatan harian');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();
  const todayLocal = getTodayLocalDate(profile.timezone);

  const linkedIds = input.activityIds ?? [];
  const sourceActivities =
    linkedIds.length > 0
      ? await prisma.activity.findMany({
          where: { id: { in: linkedIds }, studentId: profile.id },
          orderBy: [{ date: 'asc' }, { orderIndex: 'asc' }],
          include: { attachments: true }
        })
      : [];

  const date = input.date || sourceActivities[0]?.date || todayLocal;
  const activityName =
    input.activityName?.trim() ||
    sourceActivities.map((a) => a.title).filter(Boolean).join(' & ') ||
    'Pelaksanaan Kegiatan PKL';

  const agenda =
    input.agenda?.trim() ||
    sourceActivities
      .flatMap((a) => (Array.isArray(a.agenda) ? (a.agenda as string[]) : [a.title || a.rawNote]))
      .map((line, idx) => `${idx + 1}. ${line}`)
      .join('\n') ||
    activityName;

  const implementation =
    input.implementation?.trim() ||
    sourceActivities
      .map((a) => a.implementation || a.structuredNote || a.rawNote)
      .filter(Boolean)
      .join('\n') ||
    'Melaksanakan kegiatan sesuai penugasan.';

  const workProcess =
    input.workProcess?.trim() ||
    sourceActivities
      .map((a, idx) => `Tahap ${idx + 1} (${a.date}): ${a.structuredNote || a.rawNote}`)
      .join('\n') ||
    implementation;

  const workResult =
    input.workResult !== undefined
      ? input.workResult
      : sourceActivities
          .map((a) => a.workResult)
          .filter(Boolean)
          .join('; ') || null;

  const canSetInstructorNote = actor.role === Role.INSTRUCTOR || actor.role === Role.ADMIN;

  const created = await prisma.$transaction(async (tx) => {
    const note = await tx.activityNote.create({
      data: {
        studentId: profile.id,
        date,
        activityName,
        agenda,
        implementation,
        workProcess,
        workResult,
        instructorNote: canSetInstructorNote ? (input.instructorNote ?? null) : null,
        instructorId: canSetInstructorNote && input.instructorNote ? actor.id : null,
        status: input.status ?? ActivityNoteStatus.DRAFT
      }
    });

    if (sourceActivities.length > 0) {
      await tx.activityNoteLink.createMany({
        data: sourceActivities.map((a) => ({
          activityNoteId: note.id,
          activityId: a.id
        }))
      });
    }

    const combinedAttachmentIds = new Set<string>(input.attachmentIds ?? []);
    for (const act of sourceActivities) {
      for (const att of act.attachments) {
        combinedAttachmentIds.add(att.id);
      }
    }

    if (combinedAttachmentIds.size > 0) {
      await tx.attachment.updateMany({
        where: {
          id: { in: Array.from(combinedAttachmentIds) },
          studentId: profile.id
        },
        data: { activityNoteId: note.id }
      });
    }

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: profile.id,
        action: 'ACTIVITY_NOTE_CREATED',
        entityType: 'ActivityNote',
        entityId: note.id,
        afterData: { id: note.id, activityName: note.activityName },
        ipAddress
      },
      tx
    );

    return tx.activityNote.findUniqueOrThrow({
      where: { id: note.id },
      include: activityNoteInclude
    });
  });

  return {
    ...created,
    formattedDate: formatIndonesianDate(created.date, true),
    linkedActivities: created.activityLinks.map((l) => l.activity)
  };
}

export async function updateActivityNote(
  actor: AuthenticatedUser,
  noteId: string,
  input: {
    date?: string;
    activityIds?: string[];
    activityName?: string;
    agenda?: string;
    implementation?: string;
    workProcess?: string;
    workResult?: string | null;
    instructorNote?: string | null;
    attachmentIds?: string[];
    status?: ActivityNoteStatus;
  },
  ipAddress?: string
) {
  const prisma = getPrisma();
  const existing = await prisma.activityNote.findUnique({ where: { id: noteId } });
  if (!existing) {
    throw new AppError(404, 'ACTIVITY_NOTE_NOT_FOUND', 'Catatan kegiatan tidak ditemukan');
  }

  const profile = await resolveAuthorizedStudentProfile(actor, existing.studentId);

  if (
    actor.role === Role.STUDENT &&
    input.instructorNote !== undefined &&
    input.instructorNote !== existing.instructorNote
  ) {
    throw new AppError(
      403,
      'FORBIDDEN_INSTRUCTOR_NOTE',
      'Catatan instruktur hanya dapat diisi oleh instruktur yang berwenang'
    );
  }

  if (actor.role === Role.TEACHER) {
    throw new AppError(403, 'FORBIDDEN', 'Guru pembimbing hanya memiliki akses baca pada catatan kegiatan');
  }

  const canWriteInstructorNote = actor.role === Role.INSTRUCTOR || actor.role === Role.ADMIN;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.activityNote.update({
      where: { id: noteId },
      data: {
        ...(input.date !== undefined ? { date: input.date } : {}),
        ...(input.activityName !== undefined ? { activityName: input.activityName } : {}),
        ...(input.agenda !== undefined ? { agenda: input.agenda } : {}),
        ...(input.implementation !== undefined ? { implementation: input.implementation } : {}),
        ...(input.workProcess !== undefined ? { workProcess: input.workProcess } : {}),
        ...(input.workResult !== undefined ? { workResult: input.workResult } : {}),
        ...(canWriteInstructorNote && input.instructorNote !== undefined
          ? {
              instructorNote: input.instructorNote,
              instructorId: actor.id,
              status: input.instructorNote
                ? ActivityNoteStatus.REVIEWED
                : (input.status ?? existing.status)
            }
          : input.status !== undefined
            ? { status: input.status }
            : {})
      }
    });

    if (input.activityIds !== undefined) {
      await tx.activityNoteLink.deleteMany({ where: { activityNoteId: noteId } });
      const validActs =
        input.activityIds.length > 0
          ? await tx.activity.findMany({
              where: { id: { in: input.activityIds }, studentId: profile.id }
            })
          : [];
      if (validActs.length > 0) {
        await tx.activityNoteLink.createMany({
          data: validActs.map((a) => ({ activityNoteId: noteId, activityId: a.id }))
        });
      }
    }

    if (input.attachmentIds !== undefined) {
      await tx.attachment.updateMany({
        where: { activityNoteId: noteId, studentId: profile.id },
        data: { activityNoteId: null }
      });
      if (input.attachmentIds.length > 0) {
        await tx.attachment.updateMany({
          where: { id: { in: input.attachmentIds }, studentId: profile.id },
          data: { activityNoteId: noteId }
        });
      }
    }

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: profile.id,
        action: 'ACTIVITY_NOTE_UPDATED',
        entityType: 'ActivityNote',
        entityId: noteId,
        ipAddress
      },
      tx
    );

    return tx.activityNote.findUniqueOrThrow({
      where: { id: noteId },
      include: activityNoteInclude
    });
  });

  return {
    ...updated,
    formattedDate: formatIndonesianDate(updated.date, true),
    linkedActivities: updated.activityLinks.map((l) => l.activity)
  };
}

export async function deleteActivityNote(actor: AuthenticatedUser, noteId: string) {
  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL atau admin yang dapat menghapus catatan kegiatan');
  }
  const prisma = getPrisma();
  const existing = await prisma.activityNote.findUnique({ where: { id: noteId } });
  if (!existing) {
    throw new AppError(404, 'ACTIVITY_NOTE_NOT_FOUND', 'Catatan kegiatan tidak ditemukan');
  }
  await resolveAuthorizedStudentProfile(actor, existing.studentId);
  await prisma.activityNote.delete({ where: { id: noteId } });
  return { deleted: true };
}
