import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createActivityNote,
  deleteActivityNote,
  getActivityNoteById,
  listActivityNotes,
  updateActivityNote
} from './activityNotes.service';

export const listActivityNotesHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await listActivityNotes(req.user!, { studentId });
  return sendSuccess(res, data, 'Daftar catatan kegiatan berhasil dimuat');
});

export const getActivityNoteHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await getActivityNoteById(req.user!, req.params.id);
  return sendSuccess(res, data, 'Detail catatan kegiatan berhasil dimuat');
});

export const createActivityNoteHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await createActivityNote(req.user!, req.body, studentId, req.ip);
  return sendSuccess(res, data, 'Catatan kegiatan berhasil dibuat', 201);
});

export const updateActivityNoteHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await updateActivityNote(req.user!, req.params.id, req.body, req.ip);
  return sendSuccess(res, data, 'Catatan kegiatan berhasil diperbarui');
});

export const deleteActivityNoteHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await deleteActivityNote(req.user!, req.params.id);
  return sendSuccess(res, data, 'Catatan kegiatan berhasil dihapus');
});
