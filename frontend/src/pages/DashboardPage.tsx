import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  FileWarning,
  Loader2,
  UserCheck
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '../components/common/ErrorState';
import { JournalStatusBadge } from '../components/common/JournalStatusBadge';
import { LoadingState } from '../components/common/LoadingState';
import { DashboardStats } from '../components/dashboard/DashboardStats';
import { QuickJournalEntry } from '../components/dashboard/QuickJournalEntry';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { animatePageEntrance } from '../lib/animations';
import { getApiErrorMessage } from '../lib/apiClient';
import { dashboardService } from '../services/dashboard.service';
import { documentsService } from '../services/documents.service';

export function DashboardPage() {
  const { user, activeStudentId } = useAuth();
  const toast = useToast();
  const pageRef = useRef<HTMLDivElement>(null);
  const [downloadingDocx, setDownloadingDocx] = useState(false);

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary', activeStudentId],
    queryFn: () => dashboardService.getSummary(activeStudentId)
  });

  const recentQuery = useQuery({
    queryKey: ['dashboard', 'recent', activeStudentId],
    queryFn: () => dashboardService.getRecentActivities({ studentId: activeStudentId, limit: 5 })
  });

  useEffect(() => {
    if (summaryQuery.data) {
      animatePageEntrance(pageRef.current);
    }
  }, [summaryQuery.data]);

  const downloadMonthDocxMutation = useMutation({
    mutationFn: async (todayLocal: string) => {
      const [y, m] = todayLocal.split('-').map(Number);
      const doc = await documentsService.generate({
        type: 'COMPLETE_BUNDLE',
        format: 'DOCX',
        year: y,
        month: m,
        includeDraftJournals: true
      });
      setDownloadingDocx(true);
      try {
        await documentsService.downloadFile(doc.id, doc.fileName || 'jurnal-pkl-lengkap.docx');
      } finally {
        setDownloadingDocx(false);
      }
      return doc;
    },
    onSuccess: (doc) => {
      toast.success(`File ${doc.fileName || 'DOCX'} berhasil diunduh.`);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Gagal membuat file DOCX. Pastikan profil & jurnal terisi.'));
    }
  });

  if (summaryQuery.isLoading) {
    return <LoadingState message="Memuat dashboard PKL..." />;
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return (
      <ErrorState
        message={getApiErrorMessage(summaryQuery.error)}
        onRetry={() => void summaryQuery.refetch()}
      />
    );
  }

  const summary = summaryQuery.data;

  return (
    <div ref={pageRef} className="mx-auto w-full max-w-6xl space-y-6">
      {/* Minimalist Editorial Header */}
      <section data-tour="dash-header" data-gsap-stagger className="border-b border-zinc-200/70 pb-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-600">
              {summary.formattedToday}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
              {summary.greeting}, {user?.name}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                  summary.scheduleStatus.isWorkday
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                    : summary.scheduleStatus.isHoliday
                      ? 'border-amber-200 bg-amber-50/70 text-amber-800'
                      : 'border-zinc-200 bg-white text-zinc-600'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {summary.scheduleStatus.scheduleLabel}
              </span>
              {summary.scheduleStatus.isWorkday && (
                <span className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 font-medium tabular-nums text-zinc-600">
                  Jam Kerja: {summary.scheduleStatus.workHours.startTime} –{' '}
                  {summary.scheduleStatus.workHours.endTime}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            {summary.notifications.pendingCount > 0 ? (
              <Link
                to="/jurnal"
                className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50/70 px-3.5 py-1.5 text-xs font-medium text-amber-900 transition hover:bg-amber-100/80"
              >
                <Bell className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                <span>{summary.notifications.pendingCount} jurnal perlu diselesaikan</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 px-3.5 py-1.5 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>Semua jurnal hari kerja telah lengkap</span>
              </div>
            )}

            {!summary.profileCompleteness.isComplete && (
              <Link
                to="/profil"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Profil PKL {summary.profileCompleteness.percentage}% lengkap — Lengkapi untuk ekspor
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Clean Minimalist 3-Step Workflow Cards */}
      <section data-gsap-stagger className="grid gap-3 sm:grid-cols-3">
        <div data-tour="dash-profil-card" className="minimal-surface flex items-start gap-3 p-4">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700">
            <UserCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-zinc-900">1. Identitas PKL</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
              {summary.profileCompleteness.isComplete
                ? 'Biodata & jadwal PKL siap mengisi Sampul DOCX otomatis.'
                : `Baru ${summary.profileCompleteness.percentage}% terisi untuk kop dokumen.`}
            </p>
            <Link
              to="/profil"
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              {summary.profileCompleteness.isComplete ? 'Sudah Lengkap ✓' : 'Lengkapi Data Form-1'}
            </Link>
          </div>
        </div>

        <div data-tour="dash-absen-card" className="minimal-surface flex items-start gap-3 p-4">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-zinc-900">2. Catat Kegiatan & Absen</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
              Tulis kegiatan singkat di bawah & catat hadir harian.
            </p>
            <Link
              to="/kehadiran"
              data-tour="dash-absen-link"
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              Buka Absen 1-Klik <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div data-tour="download-docx-card" className="minimal-surface flex flex-col justify-between gap-2.5 p-4">
          <div>
            <p className="text-xs font-semibold text-zinc-900">3. Unduh File Word (.docx)</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
              Langsung jadi file Microsoft Word rapi siap dicetak.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={downloadMonthDocxMutation.isPending || downloadingDocx}
              onClick={() => downloadMonthDocxMutation.mutate(summary.todayLocal)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-50"
            >
              {downloadMonthDocxMutation.isPending || downloadingDocx ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileDown className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              )}
              <span>Download DOCX Bulan Ini</span>
            </button>
            <Link
              to="/dokumen"
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900"
            >
              Pilih Form Lain
            </Link>
          </div>
        </div>
      </section>

      {/* Unfinished Past Workdays Notice */}
      {summary.notifications.missingWorkdayCount > 0 && (
        <div
          data-gsap-stagger
          className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200/80 bg-rose-50/60 px-4 py-3 text-sm text-rose-900 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <p className="text-xs sm:text-sm">
              Terdapat <strong>{summary.notifications.missingWorkdayCount} hari kerja</strong> bulan ini yang belum memiliki jurnal:{' '}
              {summary.notifications.missingDates
                .slice(0, 3)
                .map((d) => d.formattedDate)
                .join(', ')}
              {summary.notifications.missingDates.length > 3 ? '...' : ''}.
            </p>
          </div>
          {summary.notifications.missingDates[0] && (
            <Link
              to={`/jurnal?date=${summary.notifications.missingDates[0].date}`}
              className="shrink-0 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-rose-700"
            >
              Lengkapi Sekarang
            </Link>
          )}
        </div>
      )}

      {/* 4 Minimalist Stat Tiles */}
      <DashboardStats
        journalsThisMonth={summary.stats.journalsThisMonth}
        pendingJournals={summary.stats.pendingJournals}
        attendancePercentage={summary.stats.attendancePercentage}
        totalActivitiesRecorded={summary.stats.totalActivitiesRecorded}
      />

      {/* Quick Journal Entry */}
      <div id="quick-journal-card" data-tour="quick-journal" data-gsap-stagger>
        <QuickJournalEntry
          todayLocal={summary.todayLocal}
          formattedToday={summary.formattedToday}
          scheduleLabel={summary.scheduleStatus.scheduleLabel}
          isWorkday={summary.scheduleStatus.isWorkday}
          existingTodayJournal={summary.todayJournal}
        />
      </div>

      {/* Recent Activities */}
      <section data-gsap-stagger className="minimal-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-zinc-950">
              Aktivitas Terakhir
            </h2>
            <p className="text-xs text-zinc-500">
              Riwayat pencatatan jurnal harian terbaru beserta statusnya
            </p>
          </div>
          <Link
            to="/jurnal?tab=riwayat"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:text-zinc-950"
          >
            <span>Lihat Seluruh Riwayat</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {recentQuery.isLoading ? (
          <LoadingState compact message="Memuat aktivitas terakhir..." />
        ) : recentQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(recentQuery.error)}
            onRetry={() => void recentQuery.refetch()}
          />
        ) : !recentQuery.data || recentQuery.data.length === 0 ? (
          <p className="py-8 text-center text-sm text-zinc-400">
            Belum ada jurnal yang tercatat. Mulai isi catatan kegiatan hari ini di atas.
          </p>
        ) : (
          <div className="divide-y divide-zinc-100">
            {recentQuery.data.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-zinc-500">{item.formattedDate}</span>
                    <JournalStatusBadge status={item.status} />
                  </div>
                  <h3 className="truncate text-sm font-semibold text-zinc-900">{item.title}</h3>
                  <p className="line-clamp-2 text-xs text-zinc-500">{item.summary}</p>
                </div>
                <Link
                  to={`/jurnal?date=${item.date}`}
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 sm:self-center"
                >
                  <span>Lihat Detail</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
