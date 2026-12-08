import { apiClient } from '../lib/apiClient';
import type { ApiSuccessResponse, WorkTemplateItem } from '../types/models';

export const templatesService = {
  async list(studentId?: string): Promise<WorkTemplateItem[]> {
    const res = await apiClient.get<ApiSuccessResponse<WorkTemplateItem[]>>('/templates', {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async create(
    payload: {
      name: string;
      category: string;
      defaultWorkUnit?: string | null;
      promptHint?: string | null;
      structureHint?: string | null;
    },
    studentId?: string
  ): Promise<WorkTemplateItem> {
    const res = await apiClient.post<ApiSuccessResponse<WorkTemplateItem>>('/templates', payload, {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async update(
    id: string,
    payload: {
      name?: string;
      category?: string;
      defaultWorkUnit?: string | null;
      promptHint?: string | null;
      structureHint?: string | null;
    }
  ): Promise<WorkTemplateItem> {
    const res = await apiClient.patch<ApiSuccessResponse<WorkTemplateItem>>(
      `/templates/${id}`,
      payload
    );
    return res.data.data;
  },

  async remove(id: string): Promise<{ deleted: boolean }> {
    const res = await apiClient.delete<ApiSuccessResponse<{ deleted: boolean }>>(
      `/templates/${id}`
    );
    return res.data.data;
  }
};
