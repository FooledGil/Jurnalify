import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { AuthProvider } from '../contexts/AuthContext';
import { ToastProvider } from '../contexts/ToastContext';
import { authService } from '../services/auth.service';
import { dashboardService } from '../services/dashboard.service';
import { projectsService } from '../services/projects.service';
import type { AuthUser, DashboardSummaryResponse } from '../types/models';

vi.mock('../services/auth.service', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    refresh: vi.fn(),
    me: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn()
  }
}));

vi.mock('../services/dashboard.service', () => ({
  dashboardService: {
    getSummary: vi.fn(),
    getRecentActivities: vi.fn()
  }
}));

vi.mock('../services/projects.service', () => ({
  projectsService: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn()
  }
}));

const MOCK_STUDENT: AuthUser = {
  id: 'u-student',
  name: 'Nadia Putri',
  email: 'murid@pklsmart.id',
  username: 'nadia.putri',
  role: 'STUDENT',
  studentProfile: {
    id: 'sp-1',
    userId: 'u-student',
    instructorUserId: null,
    teacherUserId: null,
    fullName: 'Nadia Putri',
    gender: 'P',
    nisn: '0089123456',
    className: 'XII PPLG 1',
    expertiseProgram: 'RPL',
    birthPlaceDate: null,
    bloodType: null,
    schoolName: 'SMK Nusantara',
    schoolAddress: null,
    studentPhone: null,
    parentName: null,
    parentAddress: null,
    parentPhone: null,
    companyName: 'PT Sinar Digital',
    businessField: null,
    companyAddress: null,
    companyPhone: null,
    companyLeaderName: null,
    instructorName: null,
    teacherName: null,
    city: 'Bandung',
    pklStartDate: '2026-10-01',
    pklEndDate: '2027-03-31',
    timezone: 'Asia/Jakarta',
    workSchedule: null
  }
};

const MOCK_INSTRUCTOR: AuthUser = {
  id: 'u-instr',
  name: 'Hendra Saputra',
  email: 'instruktur@pklsmart.id',
  username: 'instruktur.hendra',
  role: 'INSTRUCTOR',
  supervisedStudents: [
    {
      id: 'sp-1',
      fullName: 'Nadia Putri',
      className: 'XII PPLG 1',
      schoolName: 'SMK Nusantara',
      companyName: 'PT Sinar Digital'
    }
  ]
};

const MOCK_DASHBOARD: DashboardSummaryResponse = {
  studentId: 'sp-1',
  studentName: 'Nadia Putri',
  greeting: 'Selamat pagi',
  todayLocal: '2026-12-08',
  formattedToday: 'Selasa, 8 Desember 2026',
  dayName: 'Selasa',
  timezone: 'Asia/Jakarta',
  scheduleStatus: {
    isWorkday: true,
    isHoliday: false,
    holidayName: null,
    isWithinPklPeriod: true,
    scheduleLabel: 'Hari Kerja PKL',
    workHours: { startTime: '08:00', endTime: '16:00' }
  },
  notifications: {
    pendingCount: 1,
    missingWorkdayCount: 0,
    draftCount: 0,
    todayNeedsJournal: true,
    missingDates: [],
    draftDates: [],
    hasTodayJournalCompleted: false
  },
  stats: {
    journalsThisMonth: 3,
    pendingJournals: 1,
    attendancePercentage: 100,
    totalActivitiesRecorded: 5
  },
  todayJournal: null,
  profileCompleteness: {
    filledCount: 14,
    totalCount: 14,
    percentage: 100,
    isComplete: true,
    missingFields: []
  },
  supervisionOverview: null
};

function renderWithApp(initialEntry = '/dashboard') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Authentication, Route Protection & Role-Based Responsive Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(dashboardService.getSummary).mockResolvedValue(MOCK_DASHBOARD);
    vi.mocked(dashboardService.getRecentActivities).mockResolvedValue([]);
    vi.mocked(projectsService.list).mockResolvedValue([]);
  });

  it('redirects unauthenticated users to /login, validates inputs, and logs in cleanly', async () => {
    vi.mocked(authService.refresh).mockRejectedValue(new Error('No session'));
    vi.mocked(authService.login).mockResolvedValue({
      user: MOCK_STUDENT,
      accessToken: 'tok-123'
    });
    vi.mocked(authService.me).mockResolvedValue(MOCK_STUDENT);

    const user = userEvent.setup();
    renderWithApp('/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Masuk ke Jurnal PKL Smart/i })).toBeInTheDocument();
    });

    // Empty submit shows Zod validation errors
    await user.click(screen.getByRole('button', { name: /^Masuk$/i }));
    expect(await screen.findByText(/Masukkan email atau username Anda/i)).toBeInTheDocument();
    expect(screen.getByText(/Password wajib diisi/i)).toBeInTheDocument();

    // Valid login submits and opens Dashboard
    await user.type(screen.getByLabelText(/Email atau Username/i), 'murid@pklsmart.id');
    await user.type(screen.getByLabelText(/^Password$/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /^Masuk$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Selamat pagi, Nadia Putri/i)).toBeInTheDocument();
    });
  });

  it('hides supervisor-only navigation for STUDENT and toggles responsive mobile drawer', async () => {
    vi.mocked(authService.refresh).mockResolvedValue({
      user: MOCK_STUDENT,
      accessToken: 'tok-student'
    });
    vi.mocked(authService.me).mockResolvedValue(MOCK_STUDENT);

    const user = userEvent.setup();
    renderWithApp('/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/Selamat pagi, Nadia Putri/i)).toBeInTheDocument();
    });

    // Student sees Profil PKL & standard menus, NOT Panel Pembimbing
    expect(screen.getByRole('link', { name: /Profil PKL/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Panel Pembimbing/i })).not.toBeInTheDocument();

    // Mobile drawer opens and closes
    await user.click(screen.getByRole('button', { name: /Buka menu navigasi/i }));
    expect(screen.getByRole('dialog', { name: /Menu navigasi mobile/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tutup menu navigasi/i }));
    expect(screen.queryByRole('dialog', { name: /Menu navigasi mobile/i })).not.toBeInTheDocument();
  });

  it('shows Panel Pembimbing and hides student-only Profil PKL menu for INSTRUCTOR', async () => {
    vi.mocked(authService.refresh).mockResolvedValue({
      user: MOCK_INSTRUCTOR,
      accessToken: 'tok-instr'
    });
    vi.mocked(authService.me).mockResolvedValue(MOCK_INSTRUCTOR);
    vi.mocked(dashboardService.getSummary).mockResolvedValue({
      ...MOCK_DASHBOARD,
      supervisionOverview: {
        totalAssignedStudents: 1,
        pendingJournalApprovals: 2,
        pendingAttendanceCorrections: 1
      }
    });

    renderWithApp('/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /Panel Pembimbing/i })).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: /Profil PKL/i })).not.toBeInTheDocument();
  });
});
