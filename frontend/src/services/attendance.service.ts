import { apiClient } from '../lib/apiClient';
import type {
  ApiSuccessResponse,
  AttendanceCorrectionItem,
  AttendanceRecordItem,
  AttendanceStatus,
  AttendanceSummaryResponse,
  CorrectionStatus,
  PaginationMeta
} from '../types/models';

export const attendanceService = {
  async list(params?: {
    year?: number;
    month?: number;
    startDate?: string;
    endDate?: string;
    status?: AttendanceStatus;
    studentId?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: AttendanceRecordItem[]; meta?: PaginationMeta }> {
    const res = await apiClient.get<ApiSuccessResponse<AttendanceRecordItem[]>>('/attendance', {
      params
    });
    return { items: res.data.data, meta: res.data.meta };
  },

  async getByDate(date: string, studentId?: string) {
    const res = await apiClient.get<
      ApiSuccessResponse<{
        date: string;
        formattedDate: string;
        isEffectiveWorkday: boolean;
        isHoliday: boolean;
        holidayName: string | null;
        record: AttendanceRecordItem | null;
        effectiveStatus: AttendanceStatus | null;
      }>
    >(`/attendance/${date}`, {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async record(payload: {
    date: string;
    status: AttendanceStatus;
    notes?: string | null;
    proofAttachmentId?: string | null;
    studentId?: string;
  }): Promise<AttendanceRecordItem> {
    const res = await apiClient.post<ApiSuccessResponse<AttendanceRecordItem>>(
      '/attendance',
      payload
    );
    return res.data.data;
  },

  async updateStatus(
    attendanceId: string,
    payload: { status: AttendanceStatus; notes?: string | null }
  ): Promise<AttendanceRecordItem> {
    const res = await apiClient.patch<ApiSuccessResponse<AttendanceRecordItem>>(
      `/attendance/${attendanceId}`,
      payload
    );
    return res.data.data;
  },

  async getSummary(params?: {
    year?: number;
    month?: number;
    startDate?: string;
    endDate?: string;
    studentId?: string;
  }): Promise<AttendanceSummaryResponse> {
    const res = await apiClient.get<ApiSuccessResponse<AttendanceSummaryResponse>>(
      '/attendance/summary',
      { params }
    );
    return res.data.data;
  },

  async listCorrections(studentId?: string): Promise<AttendanceCorrectionItem[]> {
    const res = await apiClient.get<ApiSuccessResponse<AttendanceCorrectionItem[]>>(
      '/attendance/corrections',
      { params: studentId ? { studentId } : undefined }
    );
    return res.data.data;
  },

  async submitCorrection(payload: {
    date: string;
    requestedStatus: 'PRESENT' | 'SICK' | 'PERMITTED' | 'ABSENT';
    reason: string;
    proofAttachmentId?: string | null;
  }): Promise<AttendanceCorrectionItem> {
    const res = await apiClient.post<ApiSuccessResponse<AttendanceCorrectionItem>>(
      '/attendance/corrections',
      payload
    );
    return res.data.data;
  },

  async reviewCorrection(
    correctionId: string,
    payload: { status: Exclude<CorrectionStatus, 'PENDING'>; reviewNote?: string | null }
  ): Promise<AttendanceCorrectionItem> {
    const res = await apiClient.patch<ApiSuccessResponse<AttendanceCorrectionItem>>(
      `/attendance/corrections/${correctionId}`,
      payload
    );
    return res.data.data;
  }
};
