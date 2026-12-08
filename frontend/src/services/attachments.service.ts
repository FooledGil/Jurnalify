import { apiClient } from '../lib/apiClient';
import type { ApiSuccessResponse, AttachmentItem } from '../types/models';

export const attachmentsService = {
  async list(studentId?: string): Promise<AttachmentItem[]> {
    const res = await apiClient.get<ApiSuccessResponse<AttachmentItem[]>>('/attachments', {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async upload(
    file: File,
    meta?: { activityId?: string; activityNoteId?: string; studentId?: string }
  ): Promise<AttachmentItem> {
    const formData = new FormData();
    formData.append('file', file);
    if (meta?.activityId) formData.append('activityId', meta.activityId);
    if (meta?.activityNoteId) formData.append('activityNoteId', meta.activityNoteId);
    if (meta?.studentId) formData.append('studentId', meta.studentId);

    const res = await apiClient.post<ApiSuccessResponse<AttachmentItem>>('/attachments', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data.data;
  },

  async remove(id: string): Promise<{ deleted: boolean }> {
    const res = await apiClient.delete<ApiSuccessResponse<{ deleted: boolean }>>(
      `/attachments/${id}`
    );
    return res.data.data;
  }
};
