import crypto from 'crypto';
import path from 'path';
import { getPrisma } from '../../config/database';
import { AuthenticatedUser, resolveAuthorizedStudentProfile } from '../../utils/accessControl';
import { AppError } from '../../utils/AppError';
import { storageAdapter } from './storage.adapter';

const ALLOWED_MIME_MAP: Record<
  string,
  { extensions: string[]; checkMagic: (buf: Buffer) => boolean }
> = {
  'image/jpeg': {
    extensions: ['.jpg', '.jpeg'],
    checkMagic: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  },
  'image/png': {
    extensions: ['.png'],
    checkMagic: (b) =>
      b.length >= 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47
  },
  'image/webp': {
    extensions: ['.webp'],
    checkMagic: (b) =>
      b.length >= 12 &&
      b.subarray(0, 4).toString('ascii') === 'RIFF' &&
      b.subarray(8, 12).toString('ascii') === 'WEBP'
  },
  'application/pdf': {
    extensions: ['.pdf'],
    checkMagic: (b) => b.length >= 4 && b.subarray(0, 4).toString('ascii') === '%PDF'
  }
};

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function sanitizeOriginalFilename(originalName: string): string {
  const base = path.basename(originalName).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || 'attachment';
}

export function attachSignedUrl<T extends { id: string; storageKey: string }>(attachment: T) {
  const sig = storageAdapter.getSignedAccessToken(attachment.storageKey, 7200);
  return {
    ...attachment,
    url: `/api/v1/attachments/${attachment.id}/file?sig=${encodeURIComponent(sig)}`
  };
}

export async function uploadAttachment(
  actor: AuthenticatedUser,
  file: Express.Multer.File | undefined,
  meta: {
    activityId?: string;
    activityNoteId?: string;
    studentId?: string;
  }
) {
  if (!file) {
    throw new AppError(400, 'FILE_REQUIRED', 'Pilih file foto atau dokumen untuk diunggah');
  }

  if (file.size <= 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new AppError(400, 'INVALID_FILE_SIZE', 'Ukuran file maksimal 5 MB');
  }

  const rule = ALLOWED_MIME_MAP[file.mimetype];
  const ext = path.extname(file.originalname).toLowerCase();
  if (!rule || !rule.extensions.includes(ext)) {
    throw new AppError(
      400,
      'UNSUPPORTED_FILE_TYPE',
      'Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.'
    );
  }

  if (!rule.checkMagic(file.buffer)) {
    throw new AppError(
      400,
      'INVALID_FILE_SIGNATURE',
      'Isi file tidak sesuai dengan format ekstensi yang dikirimkan'
    );
  }

  const profile = await resolveAuthorizedStudentProfile(actor, meta.studentId, {
    allowWriteByTeacher: false
  });
  const prisma = getPrisma();

  if (meta.activityId) {
    const act = await prisma.activity.findFirst({
      where: { id: meta.activityId, studentId: profile.id }
    });
    if (!act) {
      throw new AppError(404, 'ACTIVITY_NOT_FOUND', 'Aktivitas tujuan lampiran tidak ditemukan');
    }
  }

  if (meta.activityNoteId) {
    const note = await prisma.activityNote.findFirst({
      where: { id: meta.activityNoteId, studentId: profile.id }
    });
    if (!note) {
      throw new AppError(404, 'ACTIVITY_NOTE_NOT_FOUND', 'Catatan kegiatan tujuan tidak ditemukan');
    }
  }

  const uuid = crypto.randomUUID();
  const sanitizedName = sanitizeOriginalFilename(file.originalname);
  const storageKey = `attachments/${profile.id}/${uuid}${ext}`;

  await storageAdapter.saveObject(storageKey, file.buffer);

  const created = await prisma.attachment.create({
    data: {
      studentId: profile.id,
      activityId: meta.activityId || null,
      activityNoteId: meta.activityNoteId || null,
      originalName: file.originalname.slice(0, 180),
      sanitizedName,
      mimeType: file.mimetype,
      size: file.size,
      storageKey
    }
  });

  return attachSignedUrl(created);
}

export async function listStudentAttachments(actor: AuthenticatedUser, studentId?: string) {
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();
  const items = await prisma.attachment.findMany({
    where: { studentId: profile.id },
    orderBy: { createdAt: 'desc' }
  });
  return items.map(attachSignedUrl);
}

export async function readProtectedAttachment(
  attachmentId: string,
  options: { actor?: AuthenticatedUser; sig?: string }
) {
  const prisma = getPrisma();
  const attachment = await prisma.attachment.findUnique({ where: { id: attachmentId } });
  if (!attachment) {
    throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'Lampiran file tidak ditemukan');
  }

  let authorized = false;
  if (options.sig && storageAdapter.verifySignedAccessToken(attachment.storageKey, options.sig)) {
    authorized = true;
  } else if (options.actor) {
    await resolveAuthorizedStudentProfile(options.actor, attachment.studentId);
    authorized = true;
  }

  if (!authorized) {
    throw new AppError(401, 'UNAUTHORIZED_FILE_ACCESS', 'Akses file lampiran tidak diizinkan');
  }

  const buffer = await storageAdapter.readObject(attachment.storageKey);
  return { attachment, buffer };
}

export async function deleteAttachment(actor: AuthenticatedUser, attachmentId: string) {
  const prisma = getPrisma();
  const attachment = await prisma.attachment.findUnique({ where: { id: attachmentId } });
  if (!attachment) {
    throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'Lampiran tidak ditemukan');
  }

  await resolveAuthorizedStudentProfile(actor, attachment.studentId, {
    allowWriteByTeacher: false
  });

  await storageAdapter.deleteObject(attachment.storageKey);
  await prisma.attachment.delete({ where: { id: attachmentId } });

  return { deleted: true };
}
