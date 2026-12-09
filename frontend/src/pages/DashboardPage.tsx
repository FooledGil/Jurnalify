import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  FileWarning
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '../components/common/ErrorState';
import { JournalStatusBadge } from '../components/common/JournalStatusBadge';
import { LoadingState } from '../components/common/LoadingState';
import {
  ActivityRhythmChartCard,
  DocumentScoreAndRecentCard,
  MiniCalendarAttendanceCard,
  StatusDonutCard
} from '../components/dashboard/DashboardCharts';
import { DashboardStats } from '../components/dashboard/DashboardStats';
import { QuickJournalEntry } from '../components/dashboard/QuickJournalEntry';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { animatePageEntrance } from '../lib/animations';
import { getApiErrorMessage } from '../lib/apiClient';
import { calendarService } from '../services/calendar.service';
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

  const todayParts = summaryQuery.data?.todayLocal?.split('-').map(Number);
  const activeYear = todayParts?.[0];
  const activeMonth = todayParts?.[1];

  const calendarQuery = useQuery({
    queryKey: ['calendar', 'month', activeYear, activeMonth, activeStudentId],
    queryFn: () =>
      calendarService.getMonth({
        year: activeYear,
        month: activeMonth,
        studentId: activeStudentId
      }),
    enabled: Boolean(activeYear && activeMonth)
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
  const calendarDays = calendarQuery.data?.days ?? [];
  const monthLabel = calendarQuery.data
    ? `${calendarQuery.data.monthName} ${calendarQuery.data.year}`
    : summary.formattedToday.split(', ')[1]?.replace(/^\d+\s+/, '') || 'Bulan Ini';

  return (
    <div ref={pageRef} className="mx-auto w-full max-w-[1320px] space-y-5">
      {/* Matte Obsidian Editorial Overview Header */}
      <section data-tour="dash-header" data-gsap-stagger className="border-b border-white/[0.07] pb-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6EA1FF]">
              {summary.formattedToday}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">
              {summary.greeting}, {user?.name}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${
                  summary.scheduleStatus.isWorkday
                    ? 'border-[#38D399]/30 bg-[#38D399]/10 text-[#38D399]'
                    : summary.scheduleStatus.isHoliday
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                      : 'border-white/10 bg-[#151619] text-zinc-400'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {summary.scheduleStatus.scheduleLabel}
              </span>
              {summary.scheduleStatus.isWorkday && (
                <span className="rounded-full border border-white/10 bg-[#151619] px-3 py-1 font-medium tabular-nums text-zinc-300">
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
                className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/15"
              >
                <Bell className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>{summary.notifications.pendingCount} jurnal perlu diselesaikan</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#38D399]/30 bg-[#38D399]/10 px-3.5 py-1.5 text-xs font-medium text-[#38D399]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Semua jurnal hari kerja telah lengkap</span>
              </div>
            )}

            {!summary.profileCompleteness.isComplete && (
              <Link
                to="/profil"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6EA1FF] hover:text-blue-300"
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

      {/* Unfinished Past Workdays Notice */}
      {summary.notifications.missingWorkdayCount > 0 && (
        <div
          data-gsap-stagger
          className="flex flex-col justify-between gap-3 rounded-[20px] border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <p className="text-xs sm:text-sm">
              Terdapat <strong>{summary.notifications.missingWorkdayCount} hari kerja</strong> bulan
              ini yang belum memiliki jurnal:{' '}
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
              className="shrink-0 rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500"
            >
              Lengkapi Sekarang
            </Link>
          )}
        </div>
      )}

      {/* 4 Matte Obsidian Stat Tiles */}
      <DashboardStats
        journalsThisMonth={summary.stats.journalsThisMonth}
        pendingJournals={summary.stats.pendingJournals}
        attendancePercentage={summary.stats.attendancePercentage}
        totalActivitiesRecorded={summary.stats.totalActivitiesRecorded}
      />

      {/* Outcrowd-style Row 1: Hatched Bar Chart (8 col) + Calendar Mini & Attendance Well (4 col) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ActivityRhythmChartCard
            totalActivities={summary.stats.totalActivitiesRecorded}
            journalsThisMonth={summary.stats.journalsThisMonth}
            attendancePercentage={summary.stats.attendancePercentage}
            days={calendarDays}
          />
        </div>
        <div className="lg:col-span-4">
          <MiniCalendarAttendanceCard
            monthLabel={monthLabel}
            todayLocal={summary.todayLocal}
            days={calendarDays}
            attendancePercentage={summary.stats.attendancePercentage}
            journalsThisMonth={summary.stats.journalsThisMonth}
          />
        </div>
      </div>

      {/* Outcrowd-style Row 2: Quick Journal Bento (6 col) + Donut Ring (3 col) + Tick Score & Recent (3 col) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div id="quick-journal-card" data-tour="quick-journal" data-gsap-stagger className="xl:col-span-6">
          <QuickJournalEntry
            todayLocal={summary.todayLocal}
            formattedToday={summary.formattedToday}
            scheduleLabel={summary.scheduleStatus.scheduleLabel}
            isWorkday={summary.scheduleStatus.isWorkday}
            existingTodayJournal={summary.todayJournal}
          />
        </div>

        <div className="md:col-span-6 xl:col-span-3">
          <StatusDonutCard
            journalsThisMonth={summary.stats.journalsThisMonth}
            pendingJournals={summary.stats.pendingJournals}
            totalActivitiesRecorded={summary.stats.totalActivitiesRecorded}
            profilePercentage={summary.profileCompleteness.percentage}
          />
        </div>

        <div className="md:col-span-6 xl:col-span-3">
          <DocumentScoreAndRecentCard
            profilePercentage={summary.profileCompleteness.percentage}
            isProfileComplete={summary.profileCompleteness.isComplete}
            recentItems={recentQuery.data ?? []}
            onDownloadMonthDocx={() => downloadMonthDocxMutation.mutate(summary.todayLocal)}
            isDownloading={downloadMonthDocxMutation.isPending || downloadingDocx}
          />
        </div>
      </div>

      {/* Full Recent Activities Table Bento */}
      <section data-gsap-stagger className="minimal-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-white">
              Aktivitas Terakhir
            </h2>
            <p className="text-xs text-zinc-400">
              Riwayat pencatatan jurnal harian terbaru beserta statusnya
            </p>
          </div>
          <Link
            to="/jurnal?tab=riwayat"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#1B1C20] px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:text-white"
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
          <p className="py-8 text-center text-sm text-zinc-500">
            Belum ada jurnal yang tercatat. Mulai isi catatan kegiatan hari ini di atas.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {recentQuery.data.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-zinc-400">{item.formattedDate}</span>
                    <JournalStatusBadge status={item.status} />
                  </div>
                  <h3 className="truncate text-sm font-semibold text-zinc-100">{item.title}</h3>
                  <p className="line-clamp-2 text-xs text-zinc-400">{item.summary}</p>
                </div>
                <Link
                  to={`/jurnal?date=${item.date}`}
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-white/10 bg-[#1B1C20] px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-[#23252A] sm:self-center"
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
