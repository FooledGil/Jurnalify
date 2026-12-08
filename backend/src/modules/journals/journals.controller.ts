import { Request, Response } from 'express';
import { JournalStatus } from '@prisma/client';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  approveDailyJournal,
  completeDailyJournal,
  createDailyJournal,
  deleteDailyJournal,
  getJournalByDate,
  getJournalById,
  listDailyJournals,
  reviseDailyJournal,
  updateDailyJournal
} from './journals.service';

export const listJournalsHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await listDailyJournals(
    req.user!,
    req.query as {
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
  );
  return sendSuccess(res, result.items, 'Daftar jurnal harian berhasil dimuat', 200, result.meta);
});

export const getJournalByDateHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await getJournalByDate(req.user!, req.params.date, studentId);
  return sendSuccess(res, data, 'Data jurnal berdasarkan tanggal berhasil dimuat');
});

export const getJournalByIdHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await getJournalById(req.user!, req.params.id);
  return sendSuccess(res, data, 'Detail jurnal harian berhasil dimuat');
});

export const createJournalHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await createDailyJournal(req.user!, req.body, studentId, req.ip);
  return sendSuccess(res, data, 'Draf jurnal berhasil disimpan', 201);
});

export const updateJournalHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await updateDailyJournal(req.user!, req.params.id, req.body, req.ip);
  return sendSuccess(res, data, 'Jurnal berhasil diperbarui');
});

export const deleteJournalHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await deleteDailyJournal(req.user!, req.params.id, req.ip);
  return sendSuccess(res, data, 'Jurnal berhasil dihapus');
});

export const completeJournalHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await completeDailyJournal(req.user!, req.params.id, req.ip);
  return sendSuccess(res, data, 'Jurnal harian telah ditandai selesai');
});

export const approveJournalHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await approveDailyJournal(req.user!, req.params.id, req.body, req.ip);
  return sendSuccess(res, data, 'Jurnal harian berhasil disetujui');
});

export const reviseJournalHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await reviseDailyJournal(req.user!, req.params.id, req.body, req.ip);
  return sendSuccess(res, data, 'Jurnal dibuka kembali untuk revisi');
});
