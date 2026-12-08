import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createActivity,
  deleteActivity,
  getActivityById,
  listActivities,
  updateActivity
} from './activities.service';

export const listActivitiesHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await listActivities(
    req.user!,
    req.query as {
      date?: string;
      month?: number;
      year?: number;
      projectId?: string;
      studentId?: string;
      page?: number;
      limit?: number;
    }
  );
  return sendSuccess(res, result.items, 'Daftar aktivitas berhasil dimuat', 200, result.meta);
});

export const getActivityHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await getActivityById(req.user!, req.params.id);
  return sendSuccess(res, data, 'Detail aktivitas berhasil dimuat');
});

export const createActivityHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await createActivity(req.user!, req.body, studentId);
  return sendSuccess(res, data, 'Aktivitas berhasil ditambahkan', 201);
});

export const updateActivityHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await updateActivity(req.user!, req.params.id, req.body);
  return sendSuccess(res, data, 'Aktivitas berhasil diperbarui');
});

export const deleteActivityHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await deleteActivity(req.user!, req.params.id);
  return sendSuccess(res, data, 'Aktivitas berhasil dihapus');
});
