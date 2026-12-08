import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { getAttendanceSummary } from '../attendance/attendance.service';
import {
  getDashboardSummary,
  getJournalCompletenessReport,
  getMonthlyReport,
  getRecentDashboardActivities
} from './dashboard.service';

export const dashboardSummaryHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await getDashboardSummary(req.user!, studentId);
  return sendSuccess(res, data, 'Ringkasan dashboard berhasil dimuat');
});

export const recentActivitiesHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : undefined;
  const data = await getRecentDashboardActivities(req.user!, { studentId, limit });
  return sendSuccess(res, data, 'Aktivitas terakhir berhasil dimuat');
});

export const monthlyReportHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await getMonthlyReport(req.user!, {
    year: req.query.year ? Number(req.query.year) : undefined,
    month: req.query.month ? Number(req.query.month) : undefined,
    studentId: typeof req.query.studentId === 'string' ? req.query.studentId : undefined
  });
  return sendSuccess(res, data, 'Laporan bulanan PKL berhasil dimuat');
});

export const attendanceReportHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await getAttendanceSummary(req.user!, {
    year: req.query.year ? Number(req.query.year) : undefined,
    month: req.query.month ? Number(req.query.month) : undefined,
    startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
    endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
    studentId: typeof req.query.studentId === 'string' ? req.query.studentId : undefined
  });
  return sendSuccess(res, data, 'Laporan kehadiran berhasil dimuat');
});

export const journalCompletenessReportHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await getJournalCompletenessReport(req.user!, {
      year: req.query.year ? Number(req.query.year) : undefined,
      month: req.query.month ? Number(req.query.month) : undefined,
      studentId: typeof req.query.studentId === 'string' ? req.query.studentId : undefined
    });
    return sendSuccess(res, data, 'Laporan kelengkapan jurnal berhasil dimuat');
  }
);
