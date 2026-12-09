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
import { documentsService } from '../services/documents.service';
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

vi.mock('../services/documents.service', () => ({
  documentsService: {
    getTemplates: vi.fn(),
    preview: vi.fn(),
    generate: vi.fn(),
    history: vi.fn(),
    downloadFile: vi.fn()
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

describe('Student Auth, Register CTA, First-Login Onboarding Guide & Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.mocked(dashboardService.getSummary).mockResolvedValue(MOCK_DASHBOARD);
    vi.mocked(dashboardService.getRecentActivities).mockResolvedValue([]);
    vi.mocked(projectsService.list).mockResolvedValue([]);
  });

  it('redirects unauthenticated users to student-only /login with Register button and launches first-time onboarding guide after login', async () => {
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

    // No Admin / Guru / Instruktur demo buttons; clear Register CTA is shown instead
    expect(screen.queryByRole('button', { name: /Admin/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Guru Pembimbing/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Instruktur/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Buat Akun Murid Baru/i })).toHaveAttribute(
      'href',
      '/register'
    );

    // Empty submit shows Zod validation errors
    await user.click(screen.getByRole('button', { name: /^Masuk$/i }));
    expect(await screen.findByText(/Masukkan email atau username Anda/i)).toBeInTheDocument();
    expect(screen.getByText(/Password wajib diisi/i)).toBeInTheDocument();

    // Valid login opens Dashboard and triggers first-time onboarding guide automatically
    await user.type(screen.getByLabelText(/Email atau Username/i), 'murid@pklsmart.id');
    await user.type(screen.getByLabelText(/^Password$/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /^Masuk$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Selamat pagi, Nadia Putri/i)).toBeInTheDocument();
    });

    const guideDialog = await screen.findByRole('dialog', {
      name: /Panduan Penggunaan Jurnal PKL Smart/i
    });
    expect(guideDialog).toBeInTheDocument();
    expect(screen.getByText(/Selamat Datang di Jurnal PKL Smart!/i)).toBeInTheDocument();

    // Step forward through the guide, then close and verify persistence
    await user.click(screen.getByRole('button', { name: /Lanjut/i }));
    expect(screen.getByText(/1\. Isi Identitas PKL Cukup Sekali/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Lewati Panduan/i }));
    expect(
      screen.queryByRole('dialog', { name: /Panduan Penggunaan Jurnal PKL Smart/i })
    ).not.toBeInTheDocument();
    expect(window.localStorage.getItem('jurnal_pkl_guide_done_u-student')).toBe('true');
  });

  it('reopens guide from Header button, triggers 1-click Dashboard DOCX download, and toggles responsive drawer without supervisor menus', async () => {
    window.localStorage.setItem('jurnal_pkl_guide_done_u-student', 'true');
    vi.mocked(authService.refresh).mockResolvedValue({
      user: MOCK_STUDENT,
      accessToken: 'tok-student'
    });
    vi.mocked(authService.me).mockResolvedValue(MOCK_STUDENT);
    vi.mocked(documentsService.generate).mockResolvedValue({
      id: 'doc-bundle',
      type: 'COMPLETE_BUNDLE',
      format: 'DOCX',
      status: 'COMPLETED',
      title: 'Bundel Lengkap Jurnal PKL',
      fileName: 'jurnal-pkl-lengkap.docx',
      fileSize: 92000,
      errorMessage: null,
      downloadUrl: '/api/v1/documents/doc-bundle/download',
      createdAt: '2026-12-08T02:00:00Z',
      completedAt: '2026-12-08T02:00:01Z'
    });
    vi.mocked(documentsService.downloadFile).mockResolvedValue(undefined);

    const user = userEvent.setup();
    renderWithApp('/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/Selamat pagi, Nadia Putri/i)).toBeInTheDocument();
    });

    // Guide does NOT auto-open once already completed
    expect(
      screen.queryByRole('dialog', { name: /Panduan Penggunaan Jurnal PKL Smart/i })
    ).not.toBeInTheDocument();

    // Clean student navigation only (no Panel Pembimbing)
    expect(screen.getByRole('link', { name: /Profil PKL/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Panel Pembimbing/i })).not.toBeInTheDocument();

    // 1-click Dashboard DOCX bundle download button
    await user.click(screen.getByRole('button', { name: /Download DOCX Bulan Ini/i }));
    await waitFor(() => {
      expect(documentsService.generate).toHaveBeenCalledWith({
        type: 'COMPLETE_BUNDLE',
        format: 'DOCX',
        year: 2026,
        month: 12,
        includeDraftJournals: true
      });
      expect(documentsService.downloadFile).toHaveBeenCalledWith(
        'doc-bundle',
        'jurnal-pkl-lengkap.docx'
      );
    });

    // Reopen guide via Header button
    await user.click(screen.getByRole('button', { name: /Buka panduan penggunaan/i }));
    expect(
      screen.getByRole('dialog', { name: /Panduan Penggunaan Jurnal PKL Smart/i })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Lewati Panduan/i }));

    // Mobile drawer opens and closes
    await user.click(screen.getByRole('button', { name: /Buka menu navigasi/i }));
    expect(screen.getByRole('dialog', { name: /Menu navigasi mobile/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tutup menu navigasi/i }));
    expect(screen.queryByRole('dialog', { name: /Menu navigasi mobile/i })).not.toBeInTheDocument();
  });
});
