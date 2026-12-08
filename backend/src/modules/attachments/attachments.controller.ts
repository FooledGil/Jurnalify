import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { env } from '../../config/env';
import { AuthenticatedUser } from '../../utils/accessControl';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  deleteAttachment,
  listStudentAttachments,
  readProtectedAttachment,
  uploadAttachment
} from './attachments.service';

export const listAttachmentsHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await listStudentAttachments(req.user!, studentId);
  return sendSuccess(res, data, 'Daftar lampiran berhasil dimuat');
});

export const uploadAttachmentHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await uploadAttachment(req.user!, req.file, {
    activityId: typeof req.body?.activityId === 'string' ? req.body.activityId : undefined,
    activityNoteId:
      typeof req.body?.activityNoteId === 'string' ? req.body.activityNoteId : undefined,
    studentId: typeof req.body?.studentId === 'string' ? req.body.studentId : undefined
  });
  return sendSuccess(res, data, 'File lampiran berhasil diunggah', 201);
});

export const serveAttachmentFileHandler = asyncHandler(async (req: Request, res: Response) => {
  const sig = typeof req.query.sig === 'string' ? req.query.sig : undefined;
  let actor: AuthenticatedUser | undefined = req.user;

  if (!actor) {
    const authHeader = req.headers.authorization;
    const rawToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : typeof req.query.token === 'string'
          ? req.query.token
          : undefined;
    if (rawToken) {
      try {
        const decoded = jwt.verify(rawToken, env.JWT_ACCESS_SECRET) as {
          sub: string;
          email: string;
          name: string;
          role: Role;
        };
        actor = {
          id: decoded.sub,
          email: decoded.email,
          name: decoded.name,
          role: decoded.role
        };
      } catch {
        // Ignore invalid token if sig is valid
      }
    }
  }

  const { attachment, buffer } = await readProtectedAttachment(req.params.id, { actor, sig });
  res.setHeader('Content-Type', attachment.mimeType);
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${encodeURIComponent(attachment.sanitizedName)}"`
  );
  res.setHeader('Cache-Control', 'private, max-age=3600');
  return res.send(buffer);
});

export const deleteAttachmentHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await deleteAttachment(req.user!, req.params.id);
  return sendSuccess(res, data, 'Lampiran berhasil dihapus');
});
