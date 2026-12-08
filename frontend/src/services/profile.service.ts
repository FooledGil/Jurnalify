import { apiClient } from '../lib/apiClient';
import type {
  ApiSuccessResponse,
  ProfileCompleteness,
  Role,
  StudentProfile
} from '../types/models';

export interface ProfileResponseData {
  profile: StudentProfile;
  completeness: ProfileCompleteness;
}

export interface SupervisedStudentRow extends StudentProfile {
  user: { id: string; email: string; name: string; status: string };
  instructorUser: { id: string; name: string; email: string } | null;
  teacherUser: { id: string; name: string; email: string } | null;
  _count: { dailyJournals: number; attendances: number; activities: number };
}

export interface StudentsListResponse {
  students: SupervisedStudentRow[];
  supervisors: Array<{ id: string; name: string; email: string; role: Role }>;
}

export const profileService = {
  async getProfile(studentId?: string): Promise<ProfileResponseData> {
    const res = await apiClient.get<ApiSuccessResponse<ProfileResponseData>>('/profile', {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async updateProfile(
    payload: Partial<StudentProfile> & {
      activeWorkdays?: number[];
      startTime?: string | null;
      endTime?: string | null;
    },
    studentId?: string
  ): Promise<ProfileResponseData> {
    const res = await apiClient.put<ApiSuccessResponse<ProfileResponseData>>('/profile', payload, {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async getDocumentIdentityData(studentId?: string) {
    const res = await apiClient.get<
      ApiSuccessResponse<{
        identity: Record<string, string | null | undefined>;
        completeness: ProfileCompleteness;
      }>
    >('/profile/document-data', {
      params: studentId ? { studentId } : undefined
    });
    return res.data.data;
  },

  async listSupervisedStudents(): Promise<StudentsListResponse> {
    const res = await apiClient.get<ApiSuccessResponse<StudentsListResponse>>('/students');
    return res.data.data;
  },

  async assignSupervisors(
    studentId: string,
    payload: { instructorUserId?: string | null; teacherUserId?: string | null }
  ) {
    const res = await apiClient.patch<ApiSuccessResponse<StudentProfile>>(
      `/students/${studentId}/assign`,
      payload
    );
    return res.data.data;
  }
};
