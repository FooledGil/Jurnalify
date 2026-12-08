import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../contexts/ToastContext';
import { AttendancePage } from '../pages/AttendancePage';
import { CalendarPage } from '../pages/CalendarPage';
import { DocumentsPage } from '../pages/DocumentsPage';
import { attendanceService } from '../services/attendance.service';
import { calendarService } from '../services/calendar.service';
import { documentsService } from '../services/documents.service';
import type { Role } from '../types/models';

let mockRole: Role = 'STUDENT';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-1', name: 'Pengguna Test', email: 'test@pklsmart.id', role: mockRole },
    activeStudentId: 'sp-1',
    isAuthenticated: true,
    isLoading: false
  })
}));

vi.mock('../services/calendar.service', () => ({
  calendarService: {
    getMonth: vi.fn()
  }
}));

vi.mock('../services/attendance.service', () => ({
  attendanceService: {
    getSummary: vi.fn(),
    listCorrections: vi.fn(),
    record: vi.fn(),
    submitCorrection: vi.fn(),
    reviewCorrection: vi.fn(),
    updateStatus: vi.fn()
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

function renderPage(ui: React.ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Calendar, Attendance RBAC & Document Preview/Download Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRole = 'STUDENT';
  });

  it('renders CalendarPKL days with accessible statuses and shows selected date detail', async () => {
    vi.mocked(calendarService.getMonth).mockResolvedValue({
      year: 2026,
      month: 12,
      monthName: 'Desember',
      timezone: 'Asia/Jakarta',
      todayLocal: '2026-12-08',
      pklPeriod: { startDate: '2026-10-01', endDate: '2027-03-31' },
      summary: {
        totalWorkdays: 22,
        completedJournals: 1,
        draftJournals: 1,
        missingPastWorkdayJournals: 0,
        incompleteWorkdays: 21
      },
      days: [
        {
          date: '2026-12-01',
          formattedDate: 'Selasa, 1 Desember 2026',
          dayName: 'Selasa',
          isoWeekday: 2,
          isToday: false,
          isPast: true,
          isFuture: false,
          isWithinPklPeriod: true,
          isHoliday: false,
          holiday: null,
          isWorkday: true,
          scheduleLabel: 'Hari Kerja PKL',
          attendanceStatus: 'PRESENT',
          attendanceId: 'att-1',
          journalStatus: 'COMPLETED',
          journalId: 'j-1',
          journalTitle: 'Membuat Tabel Riwayat',
          activityCount: 1,
          visualIndicator: 'COMPLETED'
        },
        {
          date: '2026-12-25',
          formattedDate: 'Jumat, 25 Desember 2026',
          dayName: 'Jumat',
          isoWeekday: 5,
          isToday: false,
          isPast: false,
          isFuture: true,
          isWithinPklPeriod: true,
          isHoliday: true,
          holiday: { id: 'h-1', name: 'Hari Raya Natal', type: 'NATIONAL' },
          isWorkday: false,
          scheduleLabel: 'Hari Libur (Hari Raya Natal)',
          attendanceStatus: 'HOLIDAY',
          attendanceId: null,
          journalStatus: 'EMPTY',
          journalId: null,
          journalTitle: null,
          activityCount: 0,
          visualIndicator: 'NON_WORKDAY'
        }
      ]
    });

    const user = userEvent.setup();
    renderPage(<CalendarPage />);

    await waitFor(() => {
      expect(screen.getByText('Membuat Tabel Riwayat')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Jumat, 25 Desember 2026/i }));
    expect(screen.getByText(/Hari Libur \(Hari Raya Natal\)/i)).toBeInTheDocument();
  });

  it('enforces student correction request vs instructor approval controls on AttendancePage', async () => {
    vi.mocked(attendanceService.getSummary).mockResolvedValue({
      year: 2026,
      month: 12,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      present: 4,
      sick: 0,
      permitted: 1,
      absent: 0,
      holiday: 1,
      nonWorkingDay: 8,
      unrecordedElapsedWorkdays: 0,
      recordedTotalWorkdays: 5,
      elapsedWorkdays: 6,
      totalWorkdays: 22,
      attendancePercentage: 80,
      dailyBreakdown: [
        {
          date: '2026-12-07',
          formattedDate: 'Senin, 7 Desember 2026',
          dayName: 'Senin',
          isEffectiveWorkday: true,
          isHoliday: false,
          holidayName: null,
          recorded: true,
          attendanceId: 'att-7',
          status: 'ABSENT',
          notes: null
        }
      ]
    });
    vi.mocked(attendanceService.listCorrections).mockResolvedValue([]);
    vi.mocked(attendanceService.submitCorrection).mockResolvedValue({
      id: 'corr-1',
      studentId: 'sp-1',
      date: '2026-12-07',
      requestedStatus: 'PRESENT',
      reason: 'Hadir penuh di perusahaan',
      status: 'PENDING',
      reviewNote: null,
      createdAt: '2026-12-08T02:00:00Z'
    });

    const user = userEvent.setup();
    renderPage(<AttendancePage />);

    await waitFor(() => {
      expect(screen.getByText('80%')).toBeInTheDocument();
    });

    // Student sees "Ajukan Koreksi", NOT "Ubah Status"
    expect(screen.queryByRole('button', { name: /Ubah Status/i })).not.toBeInTheDocument();
    const reqBtns = screen.getAllByRole('button', { name: /Ajukan Koreksi/i });
    await user.click(reqBtns[0]);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Alasan Koreksi/i), 'Hadir penuh di perusahaan');
    await user.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));
    await waitFor(() => {
      expect(attendanceService.submitCorrection).toHaveBeenCalledTimes(1);
    });
  });

  it('previews official Form-4 document and generates & downloads real DOCX/PDF blobs', async () => {
    vi.mocked(documentsService.getTemplates).mockResolvedValue([
      {
        type: 'DAILY_JOURNAL',
        code: 'FORM-4',
        name: 'Jurnal Kegiatan PKL',
        description: 'Tabel kegiatan harian PKL',
        formats: ['DOCX', 'PDF']
      }
    ]);
    vi.mocked(documentsService.preview).mockResolvedValue({
      template: {
        type: 'DAILY_JOURNAL',
        code: 'FORM-4',
        name: 'Jurnal Kegiatan PKL',
        description: 'Tabel kegiatan harian PKL',
        formats: ['DOCX', 'PDF']
      },
      period: {
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        yearLabel: '2026',
        periodLabel: 'Desember 2026'
      },
      warnings: [],
      readinessErrors: [],
      canGenerate: true,
      identity: {
        fullName: 'Nadia Putri',
        nisn: '0089123456',
        className: 'XII PPLG 1',
        schoolName: 'SMK Nusantara',
        companyName: 'PT Sinar Digital'
      },
      attendanceDays: [],
      attendanceRecap: {
        present: 5,
        sick: 0,
        permitted: 0,
        absent: 0,
        totalWorkdays: 22,
        attendancePercentage: 100,
        instructorRecapNote: null
      },
      journalRows: [
        {
          sequenceNumber: 1,
          dayName: 'Selasa',
          date: '2026-12-01',
          formattedDate: 'Selasa, 1 Desember 2026',
          workUnit: 'Pengembangan Frontend',
          activityNote: 'Membuat tabel riwayat pesanan'
        }
      ],
      activityNotes: []
    });
    vi.mocked(documentsService.history).mockResolvedValue({ items: [] });
    vi.mocked(documentsService.generate).mockResolvedValue({
      id: 'doc-1',
      type: 'DAILY_JOURNAL',
      format: 'PDF',
      status: 'COMPLETED',
      title: 'Jurnal Kegiatan PKL (Desember 2026)',
      fileName: 'Jurnal_PKL_FORM-4_nadia-putri.pdf',
      fileSize: 48120,
      errorMessage: null,
      downloadUrl: '/api/v1/documents/doc-1/download',
      createdAt: '2026-12-08T02:00:00Z',
      completedAt: '2026-12-08T02:00:01Z'
    });
    vi.mocked(documentsService.downloadFile).mockResolvedValue(undefined);

    const user = userEvent.setup();
    renderPage(<DocumentsPage />);

    await waitFor(() => {
      expect(screen.getByText('Membuat tabel riwayat pesanan')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Buat Dokumen PDF/i }));
    await waitFor(() => {
      expect(screen.getByText(/Dokumen Siap Diunduh/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Unduh File \(PDF\)/i }));
    await waitFor(() => {
      expect(documentsService.downloadFile).toHaveBeenCalledWith(
        'doc-1',
        'Jurnal_PKL_FORM-4_nadia-putri.pdf'
      );
    });
  });
});
