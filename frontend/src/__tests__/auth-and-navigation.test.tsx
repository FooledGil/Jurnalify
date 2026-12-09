import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { AuthProvider } from '../contexts/AuthContext';
import { ToastProvider } from '../contexts/ToastContext';
import { authService } from '../services/auth.service';
import { calendarService } from '../services/calendar.service';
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

vi.mock('../services/calendar.service', () => ({
  calendarService: {
    getMonth: vi.fn(),
    getDay: vi.fn(),
    getWorkdays: vi.fn(),
    getHolidays: vi.fn(),
    addHoliday: vi.fn(),
    removeHoliday: vi.fn()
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
    vi.mocked(calendarService.getMonth).mockResolvedValue({
      year: 2026,
      month: 12,
      monthName: 'Desember',
      timezone: 'Asia/Jakarta',
      todayLocal: '2026-12-08',
      pklPeriod: { startDate: '2026-10-01', endDate: '2027-03-31' },
      summary: {
        totalWorkdays: 22,
        completedJournals: 3,
        draftJournals: 1,
        missingPastWorkdayJournals: 0,
        incompleteWorkdays: 1
      },
      days: []
    });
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

    // Spotlight overlay darkens rest of screen except targeted section & floats detailed text without modal dialog
    const guideRegion = await screen.findByRole('region', {
      name: /Panduan Penggunaan Jurnal PKL Smart/i
    });
    expect(guideRegion).toBeInTheDocument();
    expect(guideRegion.className).toContain('pointer-events-none');
    expect(
      screen.queryByRole('dialog', { name: /Panduan Penggunaan Jurnal PKL Smart/i })
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('guide-backdrop')).toBeInTheDocument();
    expect(
      screen.getByText(/Status Jadwal Kerja & Pengingat Jurnal Harian/i)
    ).toBeInTheDocument();

    // Step forward through detailed guide steps, then close and verify persistence
    await user.click(screen.getByRole('button', { name: /Lanjut/i }));
    expect(
      screen.getByText(/Isi Kegiatan Harian Langsung \(Tanpa Ketik Ulang di Word\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Form-4 DOCX/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Lewati Panduan/i }));
    expect(
      screen.queryByRole('region', { name: /Panduan Penggunaan Jurnal PKL Smart/i })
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
      screen.queryByRole('region', { name: /Panduan Penggunaan Jurnal PKL Smart/i })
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
      screen.getByRole('region', { name: /Panduan Penggunaan Jurnal PKL Smart/i })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Lewati Panduan/i }));

    // Mobile drawer opens and closes
    await user.click(screen.getByRole('button', { name: /Buka menu navigasi/i }));
    expect(screen.getByRole('dialog', { name: /Menu navigasi mobile/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tutup menu navigasi/i }));
    expect(screen.queryByRole('dialog', { name: /Menu navigasi mobile/i })).not.toBeInTheDocument();
  });

  it('guides new students through 4-step complete Form-1 profile + custom mid-month pklStartDate & workdays registration wizard', async () => {
    vi.mocked(authService.refresh).mockRejectedValue(new Error('No session'));
    vi.mocked(authService.register).mockResolvedValue({
      user: MOCK_STUDENT,
      accessToken: 'tok-reg'
    });
    vi.mocked(authService.me).mockResolvedValue(MOCK_STUDENT);

    const user = userEvent.setup();
    renderWithApp('/register');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Lengkapi Profil & Daftar Akun PKL/i })
      ).toBeInTheDocument();
    });

    // Step 1: Akun & Biodata
    await user.type(screen.getByLabelText(/Nama Lengkap/i), 'Rania Permata');
    await user.type(screen.getByLabelText(/^Email/i), 'rania@pklsmart.id');
    await user.type(screen.getByLabelText(/NISN/i), '0089112233');
    await user.type(screen.getByLabelText(/Nomor HP Peserta/i), '+62 812-3344-5566');
    await user.type(screen.getByLabelText(/^Password/i), 'Password123!');
    await user.type(screen.getByLabelText(/Konfirmasi Password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /Lanjut/i }));

    // Step 2: Sekolah & Orang Tua
    await waitFor(() => {
      expect(screen.getByLabelText(/Nama Sekolah/i)).toBeInTheDocument();
    });
    await user.type(screen.getByLabelText(/Nama Sekolah/i), 'SMK Negeri 2 Purwakarta');
    await user.type(screen.getByLabelText(/^Kelas/i), 'XII PPLG 1');
    await user.type(screen.getByLabelText(/Konsentrasi Keahlian/i), 'Rekayasa Perangkat Lunak');
    await user.type(screen.getByLabelText(/Alamat Sekolah/i), 'Jl. Jend. A. Yani No. 98');
    await user.click(screen.getByRole('button', { name: /Lanjut/i }));

    // Step 3: Tempat PKL & Pembimbing
    await waitFor(() => {
      expect(screen.getByLabelText(/Nama Dunia Kerja/i)).toBeInTheDocument();
    });
    await user.type(screen.getByLabelText(/Nama Dunia Kerja/i), 'PT Sinar Digital Nusantara');
    await user.type(screen.getByLabelText(/Bidang Usaha/i), 'Pengembangan Sistem Web');
    await user.type(screen.getByLabelText(/Alamat Dunia Kerja/i), 'Jl. Asia Afrika No. 88');
    await user.type(screen.getByLabelText(/Nomor Telepon IDUKA/i), '+62 22-420-8899');
    await user.type(screen.getByLabelText(/Kota Tempat PKL/i), 'Bandung');
    await user.type(screen.getByLabelText(/Nama Instruktur Dunia Kerja/i), 'Hendra Saputra, S.Kom.');
    await user.type(screen.getByLabelText(/Nama Guru Pembimbing PKL/i), 'Dra. Ratna Sari, M.Pd.');
    await user.click(screen.getByRole('button', { name: /Lanjut/i }));

    // Step 4: Mid-month PKL Start Date (e.g. Dec 14, not Dec 1) + Custom Saturday workday
    await waitFor(() => {
      expect(screen.getByLabelText(/Tanggal Hari Pertama Masuk PKL/i)).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText(/Tanggal Hari Pertama Masuk PKL/i), {
      target: { value: '2026-12-14' }
    });
    fireEvent.change(screen.getByLabelText(/Perkiraan Tanggal Selesai PKL/i), {
      target: { value: '2027-03-31' }
    });
    // Include Saturday in activeWorkdays ([1..6])
    await user.click(screen.getByRole('button', { name: /Hari kerja Sabtu/i }));

    await user.click(screen.getByRole('button', { name: /Selesai & Buat Akun/i }));

    await waitFor(() => {
      expect(authService.register).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Rania Permata',
          email: 'rania@pklsmart.id',
          nisn: '0089112233',
          schoolName: 'SMK Negeri 2 Purwakarta',
          companyName: 'PT Sinar Digital Nusantara',
          instructorName: 'Hendra Saputra, S.Kom.',
          teacherName: 'Dra. Ratna Sari, M.Pd.',
          city: 'Bandung',
          pklStartDate: '2026-12-14',
          pklEndDate: '2027-03-31',
          activeWorkdays: [1, 2, 3, 4, 5, 6]
        })
      );
    });
  });

  it('darkens whole screen except targeted spotlight cutout in OnboardingGuide and removes Generate Jurnal AI button on Dashboard', async () => {
    const spyRect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute('data-tour') === 'dash-header') {
          return {
            top: 84,
            left: 260,
            right: 1120,
            bottom: 204,
            width: 860,
            height: 120,
            x: 260,
            y: 84,
            toJSON: () => ({})
          } as DOMRect;
        }
        return {
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          width: 0,
          height: 0,
          x: 0,
          y: 0,
          toJSON: () => ({})
        } as DOMRect;
      });

    vi.mocked(authService.refresh).mockResolvedValue({
      user: MOCK_STUDENT,
      accessToken: 'tok-spotlight'
    });
    vi.mocked(authService.me).mockResolvedValue(MOCK_STUDENT);

    try {
      renderWithApp('/dashboard');

      await waitFor(() => {
        expect(screen.getByText(/Selamat pagi, Nadia Putri/i)).toBeInTheDocument();
      });

      const spotlight = await screen.findByTestId('guide-spotlight');
      expect(spotlight).toBeInTheDocument();
      expect(spotlight.style.boxShadow).toContain('9999px rgba(9, 9, 11, 0.8');
      expect(spotlight.style.width).toBe('876px');
      expect(spotlight.style.height).toBe('136px');

      // Detailed guide tips rendered without AI buttons anywhere on Dashboard
      expect(
        screen.getByText(/Status Jadwal Kerja & Pengingat Jurnal Harian/i)
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Generate Jurnal/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Generate dengan AI/i })).not.toBeInTheDocument();
    } finally {
      spyRect.mockRestore();
    }
  });
});
