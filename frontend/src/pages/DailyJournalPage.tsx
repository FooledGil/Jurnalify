import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  FileText,
  History,
  Info,
  Search
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { JournalStatusBadge } from '../components/common/JournalStatusBadge';
import { LoadingState } from '../components/common/LoadingState';
import { PageContainer } from '../components/common/PageContainer';
import { JournalEditor } from '../components/journal/JournalEditor';
import { useAuth } from '../contexts/AuthContext';
import { getApiErrorMessage } from '../lib/apiClient';
import {
  formatIndonesianDate,
  getLocalIsoDate,
  shiftIsoDate
} from '../lib/dateFormat';
import { journalsService } from '../services/journals.service';
import type { JournalStatus } from '../types/models';

export function DailyJournalPage() {
  const { activeStudentId } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const todayIso = getLocalIsoDate();
  const activeDate = searchParams.get('date') || todayIso;
  const activeTab = searchParams.get('tab') === 'riwayat' ? 'riwayat' : 'editor';

  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState<JournalStatus | ''>('');

  const setSelectedDate = (nextDate: string) => {
    setSearchParams({ date: nextDate });
  };

  const setTab = (tab: 'editor' | 'riwayat') => {
    if (tab === 'riwayat') {
      setSearchParams({ date: activeDate, tab: 'riwayat' });
    } else {
      setSearchParams({ date: activeDate });
    }
  };

  const dayQuery = useQuery({
    queryKey: ['journals', 'by-date', activeDate, activeStudentId],
    queryFn: () => journalsService.getByDate(activeDate, activeStudentId)
  });

  const historyQuery = useQuery({
    queryKey: ['journals', 'list', historySearch, historyStatus, activeStudentId],
    queryFn: () =>
      journalsService.list({
        search: historySearch || undefined,
        status: historyStatus || undefined,
        studentId: activeStudentId,
        limit: 30
      }),
    enabled: activeTab === 'riwayat'
  });

  return (
    <PageContainer
      title="Jurnal Harian PKL"
      description="Catat kegiatan harian berdasarkan tanggal, rapikan isian tabel Form-4 DOCX, dan simpan otomatis dengan auto-save."
      actions={
        <div className="inline-flex rounded-full border border-white/10 bg-[#151619] p-1">
          <button
            type="button"
            onClick={() => setTab('editor')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'editor'
                ? 'bg-white text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Editor Harian
          </button>
          <button
            type="button"
            onClick={() => setTab('riwayat')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'riwayat'
                ? 'bg-white text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Riwayat Jurnal
          </button>
        </div>
      }
    >
      {activeTab === 'editor' ? (
        <>
          {/* Date Picker Bar */}
          <div className="minimal-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#1B1C20] text-[#6EA1FF]">
                <Calendar className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-zinc-400">Tanggal Jurnal Aktif</p>
                <p className="text-base font-semibold text-white">
                  {formatIndonesianDate(activeDate, true)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate(shiftIsoDate(activeDate, -1))}
                aria-label="Tanggal sebelumnya"
                className="minimal-btn-secondary px-3 py-1.5 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Sebelumnya
              </button>

              <label htmlFor="journal-date-picker" className="sr-only">
                Pilih Tanggal Jurnal
              </label>
              <input
                id="journal-date-picker"
                type="date"
                value={activeDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="minimal-input w-auto px-3 py-1.5 text-sm"
              />

              <button
                type="button"
                onClick={() => setSelectedDate(shiftIsoDate(activeDate, 1))}
                aria-label="Tanggal berikutnya"
                className="minimal-btn-secondary px-3 py-1.5 text-xs"
              >
                Berikutnya
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              {activeDate !== todayIso && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayIso)}
                  className="rounded-full bg-[#6EA1FF]/15 px-3 py-1.5 text-xs font-semibold text-[#6EA1FF] transition hover:bg-[#6EA1FF]/25"
                >
                  Hari Ini
                </button>
              )}
            </div>
          </div>

          {dayQuery.isLoading ? (
            <LoadingState message="Memuat jurnal untuk tanggal terpilih..." />
          ) : dayQuery.isError || !dayQuery.data ? (
            <ErrorState
              message={getApiErrorMessage(dayQuery.error)}
              onRetry={() => void dayQuery.refetch()}
            />
          ) : (
            <>
              {!dayQuery.data.calendar.isEffectiveWorkday && (
                <div className="flex items-start gap-2.5 rounded-[20px] border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  <p>
                    {dayQuery.data.calendar.isHoliday
                      ? `Tanggal ini merupakan hari libur (${dayQuery.data.calendar.holidayName}).`
                      : 'Tanggal ini bukan merupakan hari kerja PKL aktif.'}{' '}
                    Anda tetap diperbolehkan mencatat kegiatan apabila melaksanakan pekerjaan atau lembur di tanggal ini.
                  </p>
                </div>
              )}

              <JournalEditor
                date={activeDate}
                dayData={dayQuery.data}
                onJournalUpdated={(updated) => {
                  queryClient.setQueryData(
                    ['journals', 'by-date', activeDate, activeStudentId],
                    {
                      ...dayQuery.data,
                      journal: updated
                    }
                  );
                }}
              />
            </>
          )}
        </>
      ) : (
        <section className="minimal-surface space-y-4 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Cari judul, unit kerja, atau isi catatan..."
                aria-label="Cari riwayat jurnal"
                className="minimal-input py-2 pl-9 pr-3"
              />
            </div>

            <select
              value={historyStatus}
              onChange={(e) => setHistoryStatus(e.target.value as JournalStatus | '')}
              aria-label="Filter status jurnal"
              className="minimal-input w-auto px-3 py-2 text-sm"
            >
              <option value="">Semua Status</option>
              <option value="DRAFT">Draf</option>
              <option value="REVIEW_REQUIRED">Perlu diperiksa</option>
              <option value="COMPLETED">Selesai</option>
              <option value="APPROVED">Disetujui</option>
            </select>
          </div>

          {historyQuery.isLoading ? (
            <LoadingState compact message="Memuat riwayat jurnal..." />
          ) : historyQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(historyQuery.error)}
              onRetry={() => void historyQuery.refetch()}
            />
          ) : !historyQuery.data?.items.length ? (
            <EmptyState
              title="Belum ada riwayat jurnal"
              description="Belum ada jurnal yang cocok dengan filter pencarianmu."
            />
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {historyQuery.data.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-zinc-400">
                        {formatIndonesianDate(item.date, true)}
                      </span>
                      <JournalStatusBadge status={item.status} />
                      {item.workUnit && (
                        <span className="rounded-full border border-white/10 bg-[#1B1C20] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                          {item.workUnit}
                        </span>
                      )}
                    </div>
                    <h3 className="truncate text-sm font-semibold text-zinc-100">
                      {item.title || 'Kegiatan PKL Harian'}
                    </h3>
                    <p className="line-clamp-2 text-xs text-zinc-400">
                      {item.summary || item.implementation || item.activities[0]?.rawNote}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSearchParams({ date: item.date })}
                    className="minimal-btn-secondary shrink-0 px-3.5 py-1.5 text-xs"
                  >
                    Buka Jurnal
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </PageContainer>
  );
}
