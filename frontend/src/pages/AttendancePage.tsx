import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck, Loader2 } from 'lucide-react';
import { AttendanceCalendar } from '../components/attendance/AttendanceCalendar';
import { AttendanceTable } from '../components/attendance/AttendanceTable';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { PageContainer } from '../components/common/PageContainer';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getApiErrorMessage } from '../lib/apiClient';
import { formatIndonesianDate, getLocalIsoDate, getMonthNameId } from '../lib/dateFormat';
import { attendanceService } from '../services/attendance.service';
import type { AttendanceStatus } from '../types/models';

const QUICK_STATUS_OPTIONS: Array<{
  value: 'PRESENT' | 'SICK' | 'PERMITTED' | 'ABSENT';
  label: string;
  activeClass: string;
}> = [
  {
    value: 'PRESENT',
    label: 'Hadir',
    activeClass: 'border-[#38D399]/60 bg-[#38D399]/15 text-[#38D399] ring-1 ring-[#38D399]/50'
  },
  {
    value: 'SICK',
    label: 'Sakit',
    activeClass: 'border-amber-400/60 bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/50'
  },
  {
    value: 'PERMITTED',
    label: 'Izin',
    activeClass: 'border-[#6EA1FF]/60 bg-[#6EA1FF]/15 text-[#6EA1FF] ring-1 ring-[#6EA1FF]/50'
  },
  {
    value: 'ABSENT',
    label: 'Tanpa Keterangan',
    activeClass: 'border-rose-400/60 bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/50'
  }
];

export function AttendancePage() {
  const { activeStudentId } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const todayIso = getLocalIsoDate();
  const [initYear, initMonth] = todayIso.split('-').map(Number);

  const [year, setYear] = useState(initYear);
  const [month, setMonth] = useState(initMonth);

  // Student check-in form
  const [checkinDate, setCheckinDate] = useState(todayIso);
  const [checkinStatus, setCheckinStatus] = useState<'PRESENT' | 'SICK' | 'PERMITTED' | 'ABSENT'>(
    'PRESENT'
  );
  const [checkinNotes, setCheckinNotes] = useState('');

  // Direct status edit modal
  const [editingRow, setEditingRow] = useState<{
    date: string;
    attendanceId: string | null;
    status: AttendanceStatus | null;
    notes: string | null;
  } | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>('PRESENT');
  const [editNotes, setEditNotes] = useState('');

  const summaryQuery = useQuery({
    queryKey: ['attendance', 'summary', year, month, activeStudentId],
    queryFn: () => attendanceService.getSummary({ year, month, studentId: activeStudentId })
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['attendance'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['calendar'] });
  };

  const recordMutation = useMutation({
    mutationFn: () =>
      attendanceService.record({
        date: checkinDate,
        status: checkinStatus,
        notes: checkinNotes || null,
        studentId: activeStudentId
      }),
    onSuccess: () => {
      invalidateAll();
      setCheckinNotes('');
      toast.success('Kehadiran berhasil disimpan untuk rekap & Form-2 DOCX.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const directUpdateMutation = useMutation({
    mutationFn: async () => {
      if (!editingRow) return;
      if (editingRow.attendanceId) {
        return attendanceService.updateStatus(editingRow.attendanceId, {
          status: editStatus,
          notes: editNotes || null
        });
      }
      return attendanceService.record({
        date: editingRow.date,
        status: editStatus,
        notes: editNotes || null,
        studentId: activeStudentId
      });
    },
    onSuccess: () => {
      invalidateAll();
      setEditingRow(null);
      toast.success('Status kehadiran diperbarui.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <PageContainer
      title="Kehadiran PKL"
      description="Catat dan perbarui status kehadiran harian secara langsung untuk mengisi Form-2 & Rekap Form-3 DOCX otomatis."
      actions={
        <div className="flex items-center gap-2">
          <select
            aria-label="Bulan kehadiran"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-full border border-white/10 bg-[#151619] px-3.5 py-2 text-sm font-medium text-zinc-100"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {getMonthNameId(m)}
              </option>
            ))}
          </select>
          <select
            aria-label="Tahun kehadiran"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-full border border-white/10 bg-[#151619] px-3.5 py-2 text-sm font-medium text-zinc-100"
          >
            {[initYear - 1, initYear, initYear + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      }
    >
      {summaryQuery.isLoading ? (
        <LoadingState message="Memuat rekapitulasi kehadiran..." />
      ) : summaryQuery.isError || !summaryQuery.data ? (
        <ErrorState
          message={getApiErrorMessage(summaryQuery.error)}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : (
        <div data-gsap-stagger className="space-y-5">
          {/* Monthly Recap Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="minimal-surface p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#38D399]">Hadir</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-white">
                {summaryQuery.data.present}
              </p>
            </div>
            <div className="minimal-surface p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-amber-400">Sakit</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-white">
                {summaryQuery.data.sick}
              </p>
            </div>
            <div className="minimal-surface p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#6EA1FF]">Izin</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-white">
                {summaryQuery.data.permitted}
              </p>
            </div>
            <div className="minimal-surface p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-rose-400">Tanpa Keterangan</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-white">
                {summaryQuery.data.absent}
              </p>
            </div>
            <div className="minimal-surface p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">Total Hari Kerja</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-white">
                {summaryQuery.data.totalWorkdays}
              </p>
            </div>
            <div className="minimal-surface p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#38D399]">Persentase Hadir</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-white">
                {summaryQuery.data.attendancePercentage}%
              </p>
            </div>
          </div>

          {/* 1-Click Student Attendance Card */}
          <section className="minimal-surface p-5">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-[#6EA1FF]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-white">Catat Kehadiran Harian</h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Pilih status kehadiran lalu simpan. Data otomatis masuk ke rekap Form-3 saat ekspor DOCX.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_STATUS_OPTIONS.map((opt) => {
                const selected = checkinStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCheckinStatus(opt.value)}
                    className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                      selected
                        ? opt.activeClass
                        : 'border-white/10 bg-[#1B1C20] text-zinc-300 hover:bg-[#23252A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="att-date" className="block text-xs font-medium text-zinc-300">
                  Tanggal
                </label>
                <input
                  id="att-date"
                  type="date"
                  max={todayIso}
                  value={checkinDate}
                  onChange={(e) => setCheckinDate(e.target.value)}
                  className="minimal-input mt-1"
                />
              </div>
              <div>
                <label htmlFor="att-notes" className="block text-xs font-medium text-zinc-300">
                  Catatan (opsional)
                </label>
                <input
                  id="att-notes"
                  type="text"
                  value={checkinNotes}
                  onChange={(e) => setCheckinNotes(e.target.value)}
                  placeholder="Keterangan izin/sakit..."
                  className="minimal-input mt-1"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={recordMutation.isPending}
                  onClick={() => recordMutation.mutate()}
                  className="minimal-btn-primary w-full"
                >
                  {recordMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  )}
                  <span>Simpan Kehadiran</span>
                </button>
              </div>
            </div>
          </section>

          <AttendanceCalendar dailyBreakdown={summaryQuery.data.dailyBreakdown} />

          <AttendanceTable
            rows={summaryQuery.data.dailyBreakdown}
            onEditStatus={(row) => {
              setEditingRow(row);
              setEditStatus(row.status ?? 'PRESENT');
              setEditNotes(row.notes ?? '');
            }}
          />
        </div>
      )}

      {/* Direct Status Edit Modal */}
      {editingRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-att-title"
        >
          <div className="minimal-surface w-full max-w-md p-6 shadow-2xl">
            <h3 id="edit-att-title" className="text-base font-semibold text-white">
              Ubah Status Kehadiran ({formatIndonesianDate(editingRow.date, true)})
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="edit-att-status" className="block text-xs font-medium text-zinc-300">
                  Status Kehadiran
                </label>
                <select
                  id="edit-att-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as AttendanceStatus)}
                  className="minimal-input mt-1"
                >
                  <option value="PRESENT">Hadir</option>
                  <option value="SICK">Sakit</option>
                  <option value="PERMITTED">Izin</option>
                  <option value="ABSENT">Tanpa Keterangan</option>
                  <option value="HOLIDAY">Hari Libur</option>
                  <option value="NON_WORKING_DAY">Bukan Hari Kerja</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-att-notes" className="block text-xs font-medium text-zinc-300">
                  Catatan (opsional)
                </label>
                <input
                  id="edit-att-notes"
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="minimal-input mt-1"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="minimal-btn-secondary px-4 py-2 text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={directUpdateMutation.isPending}
                onClick={() => directUpdateMutation.mutate()}
                className="minimal-btn-primary px-4 py-2 text-xs"
              >
                {directUpdateMutation.isPending ? 'Menyimpan...' : 'Simpan Status'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
