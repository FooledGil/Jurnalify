import { apiClient } from '../lib/apiClient';
import type { ActivityItem, ActivityStatus, ApiSuccessResponse, PaginationMeta } from '../types/models';

export const activitiesService = {
  async list(params?: {
    date?: string;
    month?: number;
    year?: number;
    projectId?: string;
    studentId?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: ActivityItem[]; meta?: PaginationMeta }> {
    const res = await apiClient.get<ApiSuccessResponse<ActivityItem[]>>('/activities', { params });
    return { items: res.data.data, meta: res.data.meta };
  },

  async getById(id: string): Promise<ActivityItem> {
    const res = await apiClient.get<ApiSuccessResponse<ActivityItem>>(`/activities/${id}`);
    return res.data.data;
  },

  async create(
    payload: {
      date: string;
      title: string;
      rawNote: string;
      workUnit?: string | null;
      structuredNote?: string | null;
      workResult?: string | null;
      projectId?: string | null;
      templateId?: string | null;
      status?: ActivityStatus;
    },
    studentId?: string
  ): Promise<ActivityItem> {
    const res = await apiClient.post<ApiSuccessResponse<ActivityItem>>('/activities', payload, {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async update(id: string, payload: Partial<ActivityItem>): Promise<ActivityItem> {
    const res = await apiClient.patch<ApiSuccessResponse<ActivityItem>>(
      `/activities/${id}`,
      payload
    );
    return res.data.data;
  },

  async remove(id: string): Promise<{ deleted: boolean }> {
    const res = await apiClient.delete<ApiSuccessResponse<{ deleted: boolean }>>(
      `/activities/${id}`
    );
    return res.data.data;
  }
};
