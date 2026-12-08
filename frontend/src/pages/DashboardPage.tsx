import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  FileWarning,
  Users
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '../components/common/ErrorState';
import { JournalStatusBadge } from '../components/common/JournalStatusBadge';
import { LoadingState } from '../components/common/LoadingState';
import { DashboardStats } from '../components/dashboard/DashboardStats';
import { QuickJournalEntry } from '../components/dashboard/QuickJournalEntry';
import { useAuth } from '../contexts/AuthContext';
import { getApiErrorMessage } from '../lib/apiClient';
import { dashboardService } from '../services/dashboard.service';

export function DashboardPage() {
  const { user, activeStudentId } = useAuth();

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary', activeStudentId],
    queryFn: () => dashboardService.getSummary(activeStudentId)
  });

  const recentQuery = useQuery({
    queryKey: ['dashboard', 'recent', activeStudentId],
    queryFn: () => dashboardService.getRecentActivities({ studentId: activeStudentId, limit: 5 })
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
  const isStudent = user?.role === 'STUDENT';

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* Header Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              {summary.formattedToday}
            </p>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {summary.greeting}, {user?.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                  summary.scheduleStatus.isWorkday
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : summary.scheduleStatus.isHoliday
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-slate-100 text-slate-700'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {summary.scheduleStatus.scheduleLabel}
              </span>
              {summary.scheduleStatus.isWorkday && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                  Jam Kerja: {summary.scheduleStatus.workHours.startTime} –{' '}
                  {summary.scheduleStatus.workHours.endTime}
                </span>
              )}
              {!isStudent && (
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700">
                  Memantau: {summary.studentName}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            {summary.notifications.pendingCount > 0 ? (
              <Link
                to="/jurnal"
                className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 transition hover:bg-amber-100"
              >
                <Bell className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <span>
                  {summary.notifications.pendingCount} jurnal perlu diselesaikan
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Semua jurnal hari kerja telah lengkap</span>
              </div>
            )}

            {!summary.profileCompleteness.isComplete && isStudent && (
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

      {/* Supervisor overview banner if INSTRUCTOR / TEACHER / ADMIN */}
      {summary.supervisionOverview && (
        <section className="grid gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 sm:grid-cols-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs text-slate-600">Peserta Bimbingan</p>
              <p className="text-lg font-bold text-slate-900">
                {summary.supervisionOverview.totalAssignedStudents} murid
              </p>
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-600">Jurnal Menunggu Persetujuan</p>
            <p className="text-lg font-bold text-slate-900">
              {summary.supervisionOverview.pendingJournalApprovals} jurnal
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-slate-600">Koreksi Kehadiran</p>
              <p className="text-lg font-bold text-slate-900">
                {summary.supervisionOverview.pendingAttendanceCorrections} pengajuan
              </p>
            </div>
            <Link
              to="/bimbingan"
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <span>Buka Panel</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      )}

      {/* Unfinished Past Workdays Notice */}
      {summary.notifications.missingWorkdayCount > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-sm text-rose-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <p>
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
              className="shrink-0 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Lengkapi Sekarang
            </Link>
          )}
        </div>
      )}

      {/* 4 Stat Cards */}
      <DashboardStats
        journalsThisMonth={summary.stats.journalsThisMonth}
        pendingJournals={summary.stats.pendingJournals}
        attendancePercentage={summary.stats.attendancePercentage}
        totalActivitiesRecorded={summary.stats.totalActivitiesRecorded}
      />

      {/* Quick Journal Entry (primary focus for student) */}
      {isStudent && (
        <QuickJournalEntry
          todayLocal={summary.todayLocal}
          formattedToday={summary.formattedToday}
          scheduleLabel={summary.scheduleStatus.scheduleLabel}
          isWorkday={summary.scheduleStatus.isWorkday}
          existingTodayJournal={summary.todayJournal}
        />
      )}

      {/* Recent Activities */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Aktivitas Terakhir</h2>
            <p className="text-xs text-slate-500">
              Riwayat pencatatan jurnal harian terbaru beserta statusnya
            </p>
          </div>
          <Link
            to="/jurnal?tab=riwayat"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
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
          <p className="py-8 text-center text-sm text-slate-500">
            Belum ada jurnal yang tercatat. Mulai isi catatan kegiatan hari ini di atas.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentQuery.data.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      {item.formattedDate}
                    </span>
                    <JournalStatusBadge status={item.status} />
                  </div>
                  <h3 className="truncate text-sm font-semibold text-slate-900">{item.title}</h3>
                  <p className="line-clamp-2 text-xs text-slate-600">{item.summary}</p>
                </div>
                <Link
                  to={`/jurnal?date=${item.date}`}
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:self-center"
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
