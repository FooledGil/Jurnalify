import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createHoliday,
  deleteHoliday,
  getCalendarDay,
  getCalendarMonth,
  getWorkdaysConfig,
  listHolidays,
  updateWorkdaysConfig
} from './calendar.service';

export const getCalendarMonthHandler = asyncHandler(async (req: Request, res: Response) => {
  const { year, month, studentId } = req.query as {
    year?: number;
    month?: number;
    studentId?: string;
  };
  const data = await getCalendarMonth(req.user!, {
    year: year ? Number(year) : undefined,
    month: month ? Number(month) : undefined,
    studentId
  });
  return sendSuccess(res, data, 'Kalender bulanan PKL berhasil dimuat');
});

export const getCalendarDayHandler = asyncHandler(async (req: Request, res: Response) => {
  const { date, studentId } = req.query as { date?: string; studentId?: string };
  const data = await getCalendarDay(req.user!, { date, studentId });
  return sendSuccess(res, data, 'Status hari kalender PKL berhasil dimuat');
});

export const getWorkdaysHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await getWorkdaysConfig(req.user!, studentId);
  return sendSuccess(res, data, 'Konfigurasi jadwal hari kerja berhasil dimuat');
});

export const updateWorkdaysHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await updateWorkdaysConfig(req.user!, req.body, studentId, req.ip);
  return sendSuccess(res, data, 'Jadwal hari kerja berhasil diperbarui');
});

export const getHolidaysHandler = asyncHandler(async (req: Request, res: Response) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await listHolidays(req.user!, { year, studentId });
  return sendSuccess(res, data, 'Daftar hari libur berhasil dimuat');
});

export const createHolidayHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await createHoliday(req.user!, req.body, studentId);
  return sendSuccess(res, data, 'Hari libur berhasil ditambahkan', 201);
});

export const deleteHolidayHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await deleteHoliday(req.user!, req.params.id);
  return sendSuccess(res, data, 'Hari libur berhasil dihapus');
});
