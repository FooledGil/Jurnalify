import { apiClient, setAccessToken } from '../lib/apiClient';
import type { ApiSuccessResponse, AuthUser } from '../types/models';

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  username?: string;
  password: string;
  schoolName?: string;
  className?: string;
  expertiseProgram?: string;
  companyName?: string;
}

export interface AuthSessionData {
  user: AuthUser;
  accessToken: string;
}

export const authService = {
  async login(payload: LoginPayload): Promise<AuthSessionData> {
    const res = await apiClient.post<ApiSuccessResponse<AuthSessionData>>('/auth/login', payload);
    setAccessToken(res.data.data.accessToken);
    return res.data.data;
  },

  async register(payload: RegisterPayload): Promise<AuthSessionData> {
    const res = await apiClient.post<ApiSuccessResponse<AuthSessionData>>(
      '/auth/register',
      payload
    );
    setAccessToken(res.data.data.accessToken);
    return res.data.data;
  },

  async refresh(): Promise<AuthSessionData> {
    const res = await apiClient.post<ApiSuccessResponse<AuthSessionData>>('/auth/refresh');
    setAccessToken(res.data.data.accessToken);
    return res.data.data;
  },

  async me(): Promise<AuthUser> {
    const res = await apiClient.get<ApiSuccessResponse<AuthUser>>('/auth/me');
    return res.data.data;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      setAccessToken(null);
    }
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ updated: boolean }> {
    const res = await apiClient.post<ApiSuccessResponse<{ updated: boolean }>>(
      '/auth/change-password',
      payload
    );
    setAccessToken(null);
    return res.data.data;
  }
};
