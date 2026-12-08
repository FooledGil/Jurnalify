import { apiClient } from '../lib/apiClient';
import type { ApiSuccessResponse, ProjectItem, ProjectStatus } from '../types/models';

export const projectsService = {
  async list(params?: { status?: ProjectStatus; studentId?: string }): Promise<ProjectItem[]> {
    const res = await apiClient.get<ApiSuccessResponse<ProjectItem[]>>('/projects', { params });
    return res.data.data;
  },

  async create(
    payload: {
      name: string;
      description?: string | null;
      workUnit?: string | null;
      startDate: string;
      endDate?: string | null;
      status?: ProjectStatus;
    },
    studentId?: string
  ): Promise<ProjectItem> {
    const res = await apiClient.post<ApiSuccessResponse<ProjectItem>>('/projects', payload, {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async update(
    id: string,
    payload: {
      name?: string;
      description?: string | null;
      workUnit?: string | null;
      startDate?: string;
      endDate?: string | null;
      status?: ProjectStatus;
    }
  ): Promise<ProjectItem> {
    const res = await apiClient.patch<ApiSuccessResponse<ProjectItem>>(`/projects/${id}`, payload);
    return res.data.data;
  },

  async remove(id: string): Promise<{ deleted: boolean }> {
    const res = await apiClient.delete<ApiSuccessResponse<{ deleted: boolean }>>(`/projects/${id}`);
    return res.data.data;
  }
};
