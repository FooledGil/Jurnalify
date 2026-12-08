import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, ClipboardCheck, Loader2, X } from 'lucide-react';
import { AttendanceCalendar } from '../components/attendance/AttendanceCalendar';
import { AttendanceTable } from '../components/attendance/AttendanceTable';
import { AttendanceStatusBadge } from '../components/common/AttendanceStatusBadge';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { PageContainer } from '../components/common/PageContainer';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getApiErrorMessage } from '../lib/apiClient';
import { formatIndonesianDate, getLocalIsoDate, getMonthNameId } from '../lib/dateFormat';
import { attendanceService } from '../services/attendance.service';
import type { AttendanceStatus } from '../types/models';

export function AttendancePage() {
  const { user, activeStudentId } = useAuth();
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

  // Student correction modal
  const [correctionDate, setCorrectionDate] = useState<string | null>(null);
  const [correctionStatus, setCorrectionStatus] = useState<
    'PRESENT' | 'SICK' | 'PERMITTED' | 'ABSENT'
  >('PRESENT');
  const [correctionReason, setCorrectionReason] = useState('');

  // Supervisor status modal
  const [editingRow, setEditingRow] = useState<{
    date: string;
    attendanceId: string | null;
    status: AttendanceStatus | null;
    notes: string | null;
  } | null>(null);
  const [supStatus, setSupStatus] = useState<AttendanceStatus>('PRESENT');
  const [supNotes, setSupNotes] = useState('');

  const isSupervisor =
    user?.role === 'INSTRUCTOR' || user?.role === 'TEACHER' || user?.role === 'ADMIN';

  const summaryQuery = useQuery({
    queryKey: ['attendance', 'summary', year, month, activeStudentId],
    queryFn: () => attendanceService.getSummary({ year, month, studentId: activeStudentId })
  });

  const correctionsQuery = useQuery({
    queryKey: ['attendance', 'corrections', activeStudentId],
    queryFn: () => attendanceService.listCorrections(activeStudentId)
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
      toast.success('Kehadiran berhasil dicatat.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const submitCorrectionMutation = useMutation({
    mutationFn: () =>
      attendanceService.submitCorrection({
        date: correctionDate!,
        requestedStatus: correctionStatus,
        reason: correctionReason
      }),
    onSuccess: () => {
      invalidateAll();
      setCorrectionDate(null);
      setCorrectionReason('');
      toast.success('Pengajuan koreksi kehadiran dikirim untuk ditinjau instruktur.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const supervisorUpdateMutation = useMutation({
    mutationFn: async () => {
      if (!editingRow) return;
      if (editingRow.attendanceId) {
        return attendanceService.updateStatus(editingRow.attendanceId, {
          status: supStatus,
          notes: supNotes || null
        });
      }
      return attendanceService.record({
        date: editingRow.date,
        status: supStatus,
        notes: supNotes || null,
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

  const reviewCorrectionMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      attendanceService.reviewCorrection(id, { status }),
    onSuccess: (_res, vars) => {
      invalidateAll();
      toast.success(
        vars.status === 'APPROVED' ? 'Koreksi kehadiran disetujui.' : 'Pengajuan koreksi ditolak.'
      );
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <PageContainer
      title="Kehadiran PKL"
      description="Pantau rekap kehadiran bulanan, catat absensi harian, dan kelola pengajuan koreksi."
      actions={
        <div className="flex items-center gap-2">
          <select
            aria-label="Bulan kehadiran"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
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
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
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
        <div className="space-y-6">
          {/* Monthly Recap Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="text-xs font-medium text-emerald-700">Hadir</p>
              <p className="mt-1 text-2xl font-bold text-emerald-950">
                {summaryQuery.data.present}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <p className="text-xs font-medium text-amber-700">Sakit</p>
              <p className="mt-1 text-2xl font-bold text-amber-950">
                {summaryQuery.data.sick}
              </p>
            </div>
            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
              <p className="text-xs font-medium text-blue-700">Izin</p>
              <p className="mt-1 text-2xl font-bold text-blue-950">
                {summaryQuery.data.permitted}
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
              <p className="text-xs font-medium text-rose-700">Tanpa Keterangan</p>
              <p className="mt-1 text-2xl font-bold text-rose-950">
                {summaryQuery.data.absent}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Total Hari Kerja</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {summaryQuery.data.totalWorkdays}
              </p>
            </div>
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
              <p className="text-xs font-medium text-indigo-700">Persentase Hadir</p>
              <p className="mt-1 text-2xl font-bold text-indigo-950">
                {summaryQuery.data.attendancePercentage}%
              </p>
            </div>
          </div>

          {/* Explicit Student Attendance Check-in Card */}
          {user?.role === 'STUDENT' && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                <h2 className="text-base font-semibold text-slate-900">Catat Kehadiran Harian</h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Kehadiran dicatat secara eksplisit dan tidak otomatis terisi hanya karena menulis jurnal.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                <div>
                  <label htmlFor="att-date" className="block text-xs font-medium text-slate-700">
                    Tanggal
                  </label>
                  <input
                    id="att-date"
                    type="date"
                    max={todayIso}
                    value={checkinDate}
                    onChange={(e) => setCheckinDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="att-status" className="block text-xs font-medium text-slate-700">
                    Status Kehadiran
                  </label>
                  <select
                    id="att-status"
                    value={checkinStatus}
                    onChange={(e) =>
                      setCheckinStatus(
                        e.target.value as 'PRESENT' | 'SICK' | 'PERMITTED' | 'ABSENT'
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="PRESENT">Hadir</option>
                    <option value="SICK">Sakit</option>
                    <option value="PERMITTED">Izin</option>
                    <option value="ABSENT">Tanpa Keterangan</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="att-notes" className="block text-xs font-medium text-slate-700">
                    Catatan (opsional)
                  </label>
                  <input
                    id="att-notes"
                    type="text"
                    value={checkinNotes}
                    onChange={(e) => setCheckinNotes(e.target.value)}
                    placeholder="Keterangan izin/sakit..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    disabled={recordMutation.isPending}
                    onClick={() => recordMutation.mutate()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {recordMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    <span>Simpan Kehadiran</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          <AttendanceCalendar dailyBreakdown={summaryQuery.data.dailyBreakdown} />

          <AttendanceTable
            rows={summaryQuery.data.dailyBreakdown}
            userRole={user?.role ?? 'STUDENT'}
            onRequestCorrection={(d) => {
              setCorrectionDate(d);
              setCorrectionStatus('PRESENT');
              setCorrectionReason('');
            }}
            onSupervisorEdit={(row) => {
              setEditingRow(row);
              setSupStatus(row.status ?? 'PRESENT');
              setSupNotes(row.notes ?? '');
            }}
          />

          {/* Corrections History & Review Queue */}
          {correctionsQuery.data && correctionsQuery.data.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Riwayat Pengajuan Koreksi Kehadiran
              </h2>
              <div className="mt-3 divide-y divide-slate-100">
                {correctionsQuery.data.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {formatIndonesianDate(c.date, true)}
                        </span>
                        <AttendanceStatusBadge status={c.requestedStatus} />
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            c.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : c.status === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {c.status === 'APPROVED'
                            ? 'Disetujui'
                            : c.status === 'REJECTED'
                              ? 'Ditolak'
                              : 'Menunggu Peninjauan'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{c.reason}</p>
                    </div>

                    {isSupervisor && c.status === 'PENDING' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={reviewCorrectionMutation.isPending}
                          onClick={() =>
                            reviewCorrectionMutation.mutate({ id: c.id, status: 'APPROVED' })
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" /> Setujui
                        </button>
                        <button
                          type="button"
                          disabled={reviewCorrectionMutation.isPending}
                          onClick={() =>
                            reviewCorrectionMutation.mutate({ id: c.id, status: 'REJECTED' })
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <X className="h-3.5 w-3.5" /> Tolak
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Student Correction Request Modal */}
      {correctionDate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="corr-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 id="corr-modal-title" className="text-base font-bold text-slate-900">
              Ajukan Koreksi Kehadiran
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Tanggal: <strong>{formatIndonesianDate(correctionDate, true)}</strong>
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="corr-status" className="block text-xs font-medium text-slate-700">
                  Status Seharusnya
                </label>
                <select
                  id="corr-status"
                  value={correctionStatus}
                  onChange={(e) =>
                    setCorrectionStatus(
                      e.target.value as 'PRESENT' | 'SICK' | 'PERMITTED' | 'ABSENT'
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="PRESENT">Hadir</option>
                  <option value="SICK">Sakit</option>
                  <option value="PERMITTED">Izin</option>
                  <option value="ABSENT">Tanpa Keterangan</option>
                </select>
              </div>
              <div>
                <label htmlFor="corr-reason" className="block text-xs font-medium text-slate-700">
                  Alasan Koreksi
                </label>
                <textarea
                  id="corr-reason"
                  rows={3}
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="Jelaskan alasan koreksi kehadiran (minimal 5 karakter)..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectionDate(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={correctionReason.trim().length < 5 || submitCorrectionMutation.isPending}
                onClick={() => submitCorrectionMutation.mutate()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitCorrectionMutation.isPending ? 'Mengirim...' : 'Kirim Pengajuan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Supervisor Direct Edit Modal */}
      {editingRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Ubah Status Kehadiran ({formatIndonesianDate(editingRow.date, true)})
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="sup-att-status" className="block text-xs font-medium text-slate-700">
                  Status
                </label>
                <select
                  id="sup-att-status"
                  value={supStatus}
                  onChange={(e) => setSupStatus(e.target.value as AttendanceStatus)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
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
                <label htmlFor="sup-att-notes" className="block text-xs font-medium text-slate-700">
                  Catatan
                </label>
                <input
                  id="sup-att-notes"
                  type="text"
                  value={supNotes}
                  onChange={(e) => setSupNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={supervisorUpdateMutation.isPending}
                onClick={() => supervisorUpdateMutation.mutate()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {supervisorUpdateMutation.isPending ? 'Menyimpan...' : 'Simpan Status'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
