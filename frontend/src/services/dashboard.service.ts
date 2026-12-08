import { apiClient } from '../lib/apiClient';
import type {
  ApiSuccessResponse,
  DashboardSummaryResponse,
  RecentActivityCardItem
} from '../types/models';

export const dashboardService = {
  async getSummary(studentId?: string): Promise<DashboardSummaryResponse> {
    const res = await apiClient.get<ApiSuccessResponse<DashboardSummaryResponse>>(
      '/dashboard/summary',
      { params: studentId ? { studentId } : undefined }
    );
    return res.data.data;
  },

  async getRecentActivities(params?: {
    studentId?: string;
    limit?: number;
  }): Promise<RecentActivityCardItem[]> {
    const res = await apiClient.get<ApiSuccessResponse<RecentActivityCardItem[]>>(
      '/dashboard/recent-activities',
      { params }
    );
    return res.data.data;
  }
};
