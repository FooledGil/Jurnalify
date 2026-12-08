import { apiClient } from '../lib/apiClient';
import type { ActivityNoteItem, ActivityNoteStatus, ApiSuccessResponse } from '../types/models';

export interface ActivityNoteInputPayload {
  date?: string;
  activityIds?: string[];
  activityName?: string;
  agenda?: string;
  implementation?: string;
  workProcess?: string;
  workResult?: string | null;
  instructorNote?: string | null;
  attachmentIds?: string[];
  status?: ActivityNoteStatus;
}

export const activityNotesService = {
  async list(studentId?: string): Promise<ActivityNoteItem[]> {
    const res = await apiClient.get<ApiSuccessResponse<ActivityNoteItem[]>>('/activity-notes', {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async getById(id: string): Promise<ActivityNoteItem> {
    const res = await apiClient.get<ApiSuccessResponse<ActivityNoteItem>>(`/activity-notes/${id}`);
    return res.data.data;
  },

  async create(payload: ActivityNoteInputPayload, studentId?: string): Promise<ActivityNoteItem> {
    const res = await apiClient.post<ApiSuccessResponse<ActivityNoteItem>>(
      '/activity-notes',
      payload,
      { params: studentId ? { studentId } : undefined }
    );
    return res.data.data;
  },

  async update(id: string, payload: ActivityNoteInputPayload): Promise<ActivityNoteItem> {
    const res = await apiClient.patch<ApiSuccessResponse<ActivityNoteItem>>(
      `/activity-notes/${id}`,
      payload
    );
    return res.data.data;
  },

  async remove(id: string): Promise<{ deleted: boolean }> {
    const res = await apiClient.delete<ApiSuccessResponse<{ deleted: boolean }>>(
      `/activity-notes/${id}`
    );
    return res.data.data;
  }
};
