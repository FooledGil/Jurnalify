import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertCircle
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CalendarView } from '../components/calendar/CalendarView';
import { AttendanceStatusBadge } from '../components/common/AttendanceStatusBadge';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { JournalStatusBadge } from '../components/common/JournalStatusBadge';
import { LoadingState } from '../components/common/LoadingState';
import { PageContainer } from '../components/common/PageContainer';
import { useAuth } from '../contexts/AuthContext';
import { getApiErrorMessage } from '../lib/apiClient';
import { getLocalIsoDate, getMonthNameId } from '../lib/dateFormat';
import { calendarService } from '../services/calendar.service';
import type { EvaluatedDayStatus } from '../types/models';

export function CalendarPage() {
  const { activeStudentId } = useAuth();
  const todayLocal = getLocalIsoDate();
  const [initYear, initMonth] = todayLocal.split('-').map(Number);

  const [year, setYear] = useState(initYear);
  const [month, setMonth] = useState(initMonth);
  const [selectedDay, setSelectedDay] = useState<EvaluatedDayStatus | null>(null);

  const calQuery = useQuery({
    queryKey: ['calendar', 'month', year, month, activeStudentId],
    queryFn: () => calendarService.getMonth({ year, month, studentId: activeStudentId })
  });

  const shiftMonth = (delta: number) => {
    const dt = new Date(year, month - 1 + delta, 1);
    setYear(dt.getFullYear());
    setMonth(dt.getMonth() + 1);
    setSelectedDay(null);
  };

  return (
    <PageContainer
      title="Kalender PKL"
      description="Pantau jadwal hari kerja, hari libur, status kehadiran, dan kelengkapan jurnal setiap tanggal."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Bulan sebelumnya"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <select
            aria-label="Pilih bulan"
            value={month}
            onChange={(e) => {
              setMonth(Number(e.target.value));
              setSelectedDay(null);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {getMonthNameId(m)}
              </option>
            ))}
          </select>

          <select
            aria-label="Pilih tahun"
            value={year}
            onChange={(e) => {
              setYear(Number(e.target.value));
              setSelectedDay(null);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800"
          >
            {[initYear - 1, initYear, initYear + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Bulan berikutnya"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      }
    >
      {calQuery.isLoading ? (
        <LoadingState message="Memuat kalender PKL bulanan..." />
      ) : calQuery.isError || !calQuery.data ? (
        <ErrorState
          message={getApiErrorMessage(calQuery.error)}
          onRetry={() => void calQuery.refetch()}
        />
      ) : (
        <div data-gsap-stagger className="space-y-6">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="minimal-surface p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">Total Hari Kerja</p>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-950">
                {calQuery.data.summary.totalWorkdays} hari
              </p>
            </div>
            <div className="minimal-surface p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> Jurnal Selesai
              </p>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-950">
                {calQuery.data.summary.completedJournals}
              </p>
            </div>
            <div className="minimal-surface p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-amber-700">
                <Clock className="h-3.5 w-3.5" /> Masih Draf
              </p>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-950">
                {calQuery.data.summary.draftJournals}
              </p>
            </div>
            <div className="minimal-surface p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-rose-700">
                <AlertCircle className="h-3.5 w-3.5" /> Belum Diisi (Lewat)
              </p>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-950">
                {calQuery.data.summary.missingPastWorkdayJournals}
              </p>
            </div>
          </div>

          {calQuery.data.summary.completedJournals === 0 &&
            calQuery.data.summary.draftJournals === 0 && (
              <EmptyState
                icon={<CalendarIcon className="h-6 w-6 text-indigo-500" />}
                title={`Belum ada jurnal pada ${calQuery.data.monthName} ${calQuery.data.year}`}
                description="Belum ada jurnal untuk bulan ini. Mulai dengan mencatat kegiatan PKL hari ini."
                action={
                  <Link
                    to="/jurnal"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Catat Jurnal Hari Ini
                  </Link>
                }
              />
            )}

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <CalendarView
                calendar={calQuery.data}
                selectedDate={selectedDay?.date ?? null}
                onSelectDay={(day) => setSelectedDay(day)}
              />
            </div>

            {/* Detail Panel for Selected Date */}
            <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              {selectedDay ? (
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
                      Detail Tanggal
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                      {selectedDay.formattedDate}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">{selectedDay.scheduleLabel}</p>
                  </div>

                  {selectedDay.holiday && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      Hari Libur: <strong>{selectedDay.holiday.name}</strong>
                    </div>
                  )}

                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">Status Jurnal</span>
                      <JournalStatusBadge status={selectedDay.journalStatus} />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">Status Kehadiran</span>
                      <AttendanceStatusBadge status={selectedDay.attendanceStatus} />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">Jumlah Aktivitas</span>
                      <span className="text-xs font-semibold text-slate-800">
                        {selectedDay.activityCount} kegiatan
                      </span>
                    </div>
                  </div>

                  {selectedDay.journalTitle && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold uppercase text-slate-500">
                        Judul Kegiatan
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-slate-900">
                        {selectedDay.journalTitle}
                      </p>
                    </div>
                  )}

                  <Link
                    to={`/jurnal?date=${selectedDay.date}`}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <span>
                      {selectedDay.journalId ? 'Lihat / Edit Jurnal' : 'Buat Jurnal Tanggal Ini'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center">
                  <CalendarIcon className="h-8 w-8 text-slate-300" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    Pilih tanggal pada kalender
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Klik salah satu tanggal untuk melihat jadwal kerja, status kehadiran, dan ringkasan jurnal.
                  </p>
                </div>
              )}
            </aside>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
