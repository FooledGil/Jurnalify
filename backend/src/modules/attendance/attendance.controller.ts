import { Request, Response } from 'express';
import { AttendanceStatus } from '@prisma/client';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createAttendanceRecord,
  getAttendanceByDate,
  getAttendanceSummary,
  listAttendanceCorrections,
  listAttendanceRecords,
  reviewAttendanceCorrection,
  submitAttendanceCorrection,
  updateAttendanceRecord
} from './attendance.service';

export const listAttendanceHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await listAttendanceRecords(
    req.user!,
    req.query as {
      month?: number;
      year?: number;
      startDate?: string;
      endDate?: string;
      status?: AttendanceStatus;
      studentId?: string;
      page?: number;
      limit?: number;
    }
  );
  return sendSuccess(res, result.items, 'Data kehadiran berhasil dimuat', 200, result.meta);
});

export const getAttendanceSummaryHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await getAttendanceSummary(req.user!, {
    month: req.query.month ? Number(req.query.month) : undefined,
    year: req.query.year ? Number(req.query.year) : undefined,
    startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
    endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
    studentId: typeof req.query.studentId === 'string' ? req.query.studentId : undefined
  });
  return sendSuccess(res, data, 'Ringkasan kehadiran berhasil dimuat');
});

export const getMonthlyAttendanceReportHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await getAttendanceSummary(req.user!, {
      month: req.query.month ? Number(req.query.month) : undefined,
      year: req.query.year ? Number(req.query.year) : undefined,
      startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
      endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
      studentId: typeof req.query.studentId === 'string' ? req.query.studentId : undefined
    });
    return sendSuccess(res, data, 'Laporan bulanan kehadiran berhasil dimuat');
  }
);

export const getAttendanceByDateHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await getAttendanceByDate(req.user!, req.params.date, studentId);
  return sendSuccess(res, data, 'Status kehadiran tanggal berhasil dimuat');
});

export const createAttendanceHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await createAttendanceRecord(req.user!, req.body, req.ip);
  return sendSuccess(res, data, 'Kehadiran berhasil dicatat', 201);
});

export const updateAttendanceHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await updateAttendanceRecord(req.user!, req.params.id, req.body, req.ip);
  return sendSuccess(res, data, 'Status kehadiran berhasil diperbarui');
});

export const listCorrectionsHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await listAttendanceCorrections(req.user!, studentId);
  return sendSuccess(res, data, 'Daftar koreksi kehadiran berhasil dimuat');
});

export const submitCorrectionHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await submitAttendanceCorrection(req.user!, req.body);
  return sendSuccess(res, data, 'Pengajuan koreksi kehadiran berhasil dikirim', 201);
});

export const reviewCorrectionHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await reviewAttendanceCorrection(req.user!, req.params.id, req.body, req.ip);
  return sendSuccess(res, data, 'Pengajuan koreksi berhasil ditinjau');
});
