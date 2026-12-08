import { apiClient } from '../lib/apiClient';
import type {
  ApiSuccessResponse,
  CalendarMonthResponse,
  HolidayItem,
  HolidayType,
  WorkSchedule
} from '../types/models';

export const calendarService = {
  async getMonth(params: {
    year?: number;
    month?: number;
    studentId?: string;
  }): Promise<CalendarMonthResponse> {
    const res = await apiClient.get<ApiSuccessResponse<CalendarMonthResponse>>(
      '/calendar/month',
      { params }
    );
    return res.data.data;
  },

  async getDay(params: { date?: string; studentId?: string }) {
    const res = await apiClient.get<ApiSuccessResponse<Record<string, unknown>>>('/calendar/day', {
      params
    });
    return res.data.data;
  },

  async getWorkdays(studentId?: string) {
    const res = await apiClient.get<
      ApiSuccessResponse<{
        studentId: string;
        timezone: string;
        pklStartDate: string | null;
        pklEndDate: string | null;
        workSchedule: WorkSchedule;
      }>
    >('/calendar/workdays', {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async updateWorkdays(
    payload: {
      activeWorkdays: number[];
      startTime?: string | null;
      endTime?: string | null;
      specialWorkDates?: string[];
      customOffDates?: string[];
    },
    studentId?: string
  ): Promise<WorkSchedule> {
    const res = await apiClient.put<ApiSuccessResponse<WorkSchedule>>(
      '/calendar/workdays',
      payload,
      { params: studentId ? { studentId } : undefined }
    );
    return res.data.data;
  },

  async listHolidays(params?: { year?: number; studentId?: string }): Promise<HolidayItem[]> {
    const res = await apiClient.get<ApiSuccessResponse<HolidayItem[]>>('/calendar/holidays', {
      params
    });
    return res.data.data;
  },

  async createHoliday(payload: {
    date: string;
    name: string;
    type: HolidayType;
    description?: string | null;
    isGlobal?: boolean;
    studentId?: string;
  }): Promise<HolidayItem> {
    const res = await apiClient.post<ApiSuccessResponse<HolidayItem>>(
      '/calendar/holidays',
      payload
    );
    return res.data.data;
  },

  async deleteHoliday(holidayId: string): Promise<{ deleted: boolean }> {
    const res = await apiClient.delete<ApiSuccessResponse<{ deleted: boolean }>>(
      `/calendar/holidays/${holidayId}`
    );
    return res.data.data;
  }
};
