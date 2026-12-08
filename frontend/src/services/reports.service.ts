import { apiClient } from '../lib/apiClient';
import type { ApiSuccessResponse, AttendanceSummaryResponse, JournalStatus } from '../types/models';

export interface MonthlyReportResponse {
  year: number;
  month: number;
  monthName: string;
  periodLabel: string;
  journalSummary: {
    totalWorkdays: number;
    totalRecordedJournals: number;
    completedOrApproved: number;
    byStatus: Record<JournalStatus, number>;
  };
  attendanceSummary: {
    present: number;
    sick: number;
    permitted: number;
    absent: number;
    totalWorkdays: number;
    attendancePercentage: number;
  };
  projects: Array<{
    id: string;
    name: string;
    status: string;
    totalActivities: number;
  }>;
}

export const reportsService = {
  async getMonthly(params?: { year?: number; month?: number; studentId?: string }) {
    const res = await apiClient.get<ApiSuccessResponse<MonthlyReportResponse>>(
      '/reports/monthly',
      { params }
    );
    return res.data.data;
  },

  async getAttendance(params?: {
    year?: number;
    month?: number;
    startDate?: string;
    endDate?: string;
    studentId?: string;
  }) {
    const res = await apiClient.get<ApiSuccessResponse<AttendanceSummaryResponse>>(
      '/reports/attendance',
      { params }
    );
    return res.data.data;
  },

  async getJournalCompleteness(params?: { year?: number; month?: number; studentId?: string }) {
    const res = await apiClient.get<ApiSuccessResponse<Record<string, unknown>>>(
      '/reports/journal-completeness',
      { params }
    );
    return res.data.data;
  }
};
