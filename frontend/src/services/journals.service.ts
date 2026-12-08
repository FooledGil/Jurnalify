import { apiClient } from '../lib/apiClient';
import type {
  ActivityStatus,
  ApiSuccessResponse,
  DailyJournalItem,
  JournalByDateResponse,
  JournalStatus,
  PaginationMeta
} from '../types/models';

export interface JournalActivityInput {
  id?: string;
  title?: string;
  rawNote: string;
  workUnit?: string | null;
  structuredNote?: string | null;
  agenda?: string[];
  implementation?: string | null;
  workResult?: string | null;
  additionalNotes?: string | null;
  projectId?: string | null;
  templateId?: string | null;
  attachmentIds?: string[];
  status?: ActivityStatus;
}

export interface SaveJournalPayload {
  date?: string;
  status?: 'DRAFT' | 'AI_GENERATED' | 'REVIEW_REQUIRED';
  title?: string | null;
  summary?: string | null;
  workUnit?: string | null;
  agenda?: string[];
  implementation?: string | null;
  workResult?: string | null;
  journalNotes?: string | null;
  missingInformation?: string[];
  activities?: JournalActivityInput[];
}

export const journalsService = {
  async list(params?: {
    month?: number;
    year?: number;
    startDate?: string;
    endDate?: string;
    status?: JournalStatus;
    projectId?: string;
    search?: string;
    studentId?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: DailyJournalItem[]; meta?: PaginationMeta }> {
    const res = await apiClient.get<ApiSuccessResponse<DailyJournalItem[]>>('/journals', {
      params
    });
    return { items: res.data.data, meta: res.data.meta };
  },

  async getById(id: string): Promise<DailyJournalItem> {
    const res = await apiClient.get<ApiSuccessResponse<DailyJournalItem>>(`/journals/${id}`);
    return res.data.data;
  },

  async getByDate(date: string, studentId?: string): Promise<JournalByDateResponse> {
    const res = await apiClient.get<ApiSuccessResponse<JournalByDateResponse>>(
      `/journals/by-date/${date}`,
      { params: studentId ? { studentId } : undefined }
    );
    return res.data.data;
  },

  async create(
    payload: SaveJournalPayload & { date: string; activities: JournalActivityInput[] },
    studentId?: string
  ): Promise<DailyJournalItem> {
    const res = await apiClient.post<ApiSuccessResponse<DailyJournalItem>>('/journals', payload, {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async update(id: string, payload: SaveJournalPayload): Promise<DailyJournalItem> {
    const res = await apiClient.patch<ApiSuccessResponse<DailyJournalItem>>(
      `/journals/${id}`,
      payload
    );
    return res.data.data;
  },

  async remove(id: string): Promise<{ deleted: boolean }> {
    const res = await apiClient.delete<ApiSuccessResponse<{ deleted: boolean }>>(`/journals/${id}`);
    return res.data.data;
  },

  async complete(id: string): Promise<DailyJournalItem> {
    const res = await apiClient.post<ApiSuccessResponse<DailyJournalItem>>(
      `/journals/${id}/complete`
    );
    return res.data.data;
  },

  async approve(id: string, instructorNote?: string | null): Promise<DailyJournalItem> {
    const res = await apiClient.post<ApiSuccessResponse<DailyJournalItem>>(
      `/journals/${id}/approve`,
      { instructorNote }
    );
    return res.data.data;
  },

  async revise(id: string, reason?: string): Promise<DailyJournalItem> {
    const res = await apiClient.post<ApiSuccessResponse<DailyJournalItem>>(
      `/journals/${id}/revise`,
      { reason }
    );
    return res.data.data;
  }
};
