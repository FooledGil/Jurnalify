import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../contexts/ToastContext';
import { DailyJournalPage } from '../pages/DailyJournalPage';
import { aiService } from '../services/ai.service';
import { attachmentsService } from '../services/attachments.service';
import { journalsService } from '../services/journals.service';
import { projectsService } from '../services/projects.service';
import { templatesService } from '../services/templates.service';
import type { DailyJournalItem, JournalByDateResponse } from '../types/models';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-1', name: 'Nadia Putri', email: 'murid@pklsmart.id', role: 'STUDENT' },
    activeStudentId: 'sp-1',
    isAuthenticated: true,
    isLoading: false
  })
}));

vi.mock('../services/journals.service', () => ({
  journalsService: {
    getByDate: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    complete: vi.fn(),
    approve: vi.fn(),
    revise: vi.fn(),
    list: vi.fn()
  }
}));

vi.mock('../services/ai.service', () => ({
  aiService: {
    generateJournal: vi.fn()
  }
}));

vi.mock('../services/projects.service', () => ({
  projectsService: {
    list: vi.fn()
  }
}));

vi.mock('../services/templates.service', () => ({
  templatesService: {
    list: vi.fn()
  }
}));

vi.mock('../services/attachments.service', () => ({
  attachmentsService: {
    upload: vi.fn(),
    remove: vi.fn()
  }
}));

const EMPTY_DAY_RESPONSE: JournalByDateResponse = {
  date: '2026-12-08',
  formattedDate: 'Selasa, 8 Desember 2026',
  dayName: 'Selasa',
  calendar: {
    isToday: true,
    isPast: false,
    isFuture: false,
    isWithinPklPeriod: true,
    isScheduledWorkday: true,
    isHoliday: false,
    holidayName: null,
    isEffectiveWorkday: true
  },
  journal: null
};

const CREATED_JOURNAL: DailyJournalItem = {
  id: 'j-100',
  studentId: 'sp-1',
  date: '2026-12-08',
  status: 'DRAFT',
  title: 'Pengembangan Navbar',
  summary: 'Membuat navbar React',
  workUnit: 'Pengembangan Antarmuka',
  agenda: ['Membuat navbar'],
  implementation: 'Membuat navbar menggunakan React.',
  workResult: null,
  journalNotes: null,
  instructorNote: null,
  missingInformation: null,
  approvedAt: null,
  revisionCount: 0,
  createdAt: '2026-12-08T02:00:00Z',
  updatedAt: '2026-12-08T02:00:00Z',
  activities: [
    {
      id: 'act-1',
      studentId: 'sp-1',
      dailyJournalId: 'j-100',
      projectId: 'proj-1',
      templateId: null,
      date: '2026-12-08',
      orderIndex: 0,
      title: 'Pengembangan Navbar',
      rawNote: 'Hari ini bikin navbar React dan testing responsif',
      workUnit: 'Pengembangan Antarmuka',
      structuredNote: null,
      agenda: null,
      implementation: null,
      workResult: null,
      additionalNotes: null,
      status: 'IN_PROGRESS'
    }
  ]
};

function renderDailyJournal(entry = '/jurnal?date=2026-12-08') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[entry]}>
        <ToastProvider>
          <DailyJournalPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Daily Journal Entry, Project Context, Auto-Save, AI Generation & Photo Upload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(journalsService.getByDate).mockResolvedValue(EMPTY_DAY_RESPONSE);
    vi.mocked(projectsService.list).mockResolvedValue([
      {
        id: 'proj-1',
        studentId: 'sp-1',
        name: 'Portal Layanan Pelanggan',
        description: 'Frontend portal',
        workUnit: 'Pengembangan Antarmuka',
        startDate: '2026-12-01',
        endDate: null,
        status: 'ACTIVE',
        latestActivity: {
          id: 'act-prev',
          date: '2026-12-07',
          formattedDate: 'Senin, 7 Desember 2026',
          title: 'Menyusun halaman login',
          rawNote: 'Membuat halaman login kemarin',
          workResult: null,
          status: 'COMPLETED'
        }
      }
    ]);
    vi.mocked(templatesService.list).mockResolvedValue([
      {
        id: 'tpl-1',
        studentId: null,
        name: 'Pengembangan antarmuka',
        category: 'Pengembangan',
        defaultWorkUnit: 'Pengembangan antarmuka aplikasi',
        promptHint: 'Tuliskan komponen yang dikerjakan',
        structureHint: null,
        isSystem: true
      }
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows active project context without copying yesterday text and handles debounced auto-save & error recovery', async () => {
    vi.mocked(journalsService.create).mockRejectedValueOnce(new Error('Koneksi terputus'));
    vi.mocked(journalsService.create).mockResolvedValueOnce(CREATED_JOURNAL);

    renderDailyJournal();

    await waitFor(() => {
      expect(screen.getByLabelText(/Proyek atau Pekerjaan Terkait/i)).toBeInTheDocument();
    });

    // Select active project -> shows previous context card, rawNote remains empty!
    const projectSelect = screen.getByLabelText(/Proyek atau Pekerjaan Terkait/i);
    fireEvent.change(projectSelect, { target: { value: 'proj-1' } });
    expect(screen.getByText(/Menyusun halaman login/i)).toBeInTheDocument();

    const textarea = screen.getByLabelText(/Catatan Singkat Kegiatan/i) as HTMLTextAreaElement;
    expect(textarea.value).toBe('');

    // Enable fake timers only around typing + debounce
    vi.useFakeTimers();
    fireEvent.change(textarea, {
      target: { value: 'Hari ini bikin navbar React dan testing responsif' }
    });

    // Advance past 1500ms debounce -> first save fails -> form text MUST stay intact!
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.getByText(/Koneksi terputus/i)).toBeInTheDocument();
    });
    expect(textarea.value).toBe('Hari ini bikin navbar React dan testing responsif');

    // Click Coba Lagi -> succeeds and displays Tersimpan
    fireEvent.click(screen.getByRole('button', { name: /Coba Lagi/i }));
    await waitFor(() => {
      expect(screen.getByText(/Tersimpan\s*•/i)).toBeInTheDocument();
    });
  });

  it('generates AI journal draft, preserves raw note, enables editing without auto-completing, and uploads photos', async () => {
    vi.mocked(journalsService.create).mockResolvedValue({
      ...CREATED_JOURNAL,
      status: 'AI_GENERATED',
      title: 'Pengembangan Komponen Navigasi React',
      implementation: 'Membuat komponen navigasi menggunakan React.'
    });
    vi.mocked(aiService.generateJournal).mockResolvedValue({
      activity_title: 'Pengembangan Komponen Navigasi React',
      work_unit: 'Pengembangan Antarmuka Aplikasi',
      agenda: ['Membuat komponen navigasi React', 'Melakukan pengujian responsif'],
      implementation: 'Membuat komponen navigasi menggunakan React dan menguji responsivitas.',
      work_result: 'Komponen navigasi berhasil dibuat.',
      journal_notes: 'Membuat komponen navigasi menggunakan React.',
      missing_information: [],
      clarification_questions: [],
      original_raw_note: 'Membuat navbar React dan testing layout',
      provider: 'deterministic-indonesian-formal',
      used_fallback: false,
      status_recommendation: 'AI_GENERATED',
      disclaimer: 'Hasil AI perlu diperiksa sebelum digunakan sebagai jurnal resmi.'
    });
    vi.mocked(attachmentsService.upload).mockResolvedValue({
      id: 'att-1',
      studentId: 'sp-1',
      activityId: null,
      activityNoteId: null,
      originalName: 'bukti.png',
      sanitizedName: 'bukti.png',
      mimeType: 'image/png',
      size: 1024,
      storageKey: 'attachments/sp-1/bukti.png',
      url: '/api/v1/attachments/att-1/file?sig=abc',
      createdAt: '2026-12-08T02:00:00Z'
    });

    const user = userEvent.setup();
    renderDailyJournal();

    await waitFor(() => {
      expect(screen.getByLabelText(/Catatan Singkat Kegiatan/i)).toBeInTheDocument();
    });

    await user.type(
      screen.getByLabelText(/Catatan Singkat Kegiatan/i),
      'Membuat navbar React dan testing layout'
    );

    // Progressive disclosure + photo upload
    await user.click(
      screen.getByRole('button', { name: /Tampilkan hasil pekerjaan, lampiran foto/i })
    );
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], 'bukti.png', {
      type: 'image/png'
    });
    await user.upload(fileInput, pngFile);
    await waitFor(() => {
      expect(screen.getByAltText('bukti.png')).toBeInTheDocument();
    });

    // Generate AI draft
    await user.click(screen.getByRole('button', { name: /Generate dengan AI/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('Pengembangan Komponen Navigasi React')).toBeInTheDocument();
    });

    // Original raw note preserved, disclaimer shown, status NOT automatically COMPLETED
    expect(screen.getByText(/Catatan Asli Murid \(Referensi Terjaga\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Hasil AI perlu diperiksa sebelum digunakan/i)).toBeInTheDocument();
    expect(screen.getAllByText('Draf AI').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Selesai')).not.toBeInTheDocument();
  });
});
