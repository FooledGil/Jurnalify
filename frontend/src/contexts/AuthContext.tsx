import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setAccessToken, setSessionExpiredHandler } from '../lib/apiClient';
import { authService, LoginPayload, RegisterPayload } from '../services/auth.service';
import type { AuthUser } from '../types/models';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  activeStudentId: string | undefined;
  setActiveStudentId: (studentId: string | undefined) => void;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeStudentId, setActiveStudentId] = useState<string | undefined>(undefined);
  const queryClient = useQueryClient();
  const toast = useToast();

  const applyAuthenticatedUser = useCallback((u: AuthUser) => {
    setUser(u);
    if (u.role === 'STUDENT') {
      setActiveStudentId(u.studentProfile?.id);
    } else if (u.supervisedStudents && u.supervisedStudents.length > 0) {
      setActiveStudentId((prev) =>
        prev && u.supervisedStudents?.some((s) => s.id === prev)
          ? prev
          : u.supervisedStudents?.[0]?.id
      );
    } else {
      setActiveStudentId(undefined);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const fullUser = await authService.me();
    applyAuthenticatedUser(fullUser);
  }, [applyAuthenticatedUser]);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setAccessToken(null);
      setUser(null);
      setActiveStudentId(undefined);
      queryClient.clear();
      toast.warning('Sesi Anda telah berakhir. Silakan login kembali.', 'Sesi Berakhir');
    });
  }, [queryClient, toast]);

  useEffect(() => {
    let mounted = true;
    async function bootstrapSession() {
      try {
        await authService.refresh();
        const me = await authService.me();
        if (mounted) {
          applyAuthenticatedUser(me);
        }
      } catch {
        if (mounted) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }
    void bootstrapSession();
    return () => {
      mounted = false;
    };
  }, [applyAuthenticatedUser]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<AuthUser> => {
      await authService.login(payload);
      const me = await authService.me();
      applyAuthenticatedUser(me);
      queryClient.clear();
      return me;
    },
    [applyAuthenticatedUser, queryClient]
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthUser> => {
      await authService.register(payload);
      const me = await authService.me();
      applyAuthenticatedUser(me);
      queryClient.clear();
      return me;
    },
    [applyAuthenticatedUser, queryClient]
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setActiveStudentId(undefined);
    queryClient.clear();
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        activeStudentId,
        setActiveStudentId,
        login,
        register,
        logout,
        refreshUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
