import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Check, Eye, Users, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AttendanceStatusBadge } from '../components/common/AttendanceStatusBadge';
import { ErrorState } from '../components/common/ErrorState';
import { JournalStatusBadge } from '../components/common/JournalStatusBadge';
import { LoadingState } from '../components/common/LoadingState';
import { PageContainer } from '../components/common/PageContainer';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getApiErrorMessage } from '../lib/apiClient';
import { formatIndonesianDate } from '../lib/dateFormat';
import { attendanceService } from '../services/attendance.service';
import { journalsService } from '../services/journals.service';
import { profileService } from '../services/profile.service';

export function SupervisionPage() {
  const { user, activeStudentId, setActiveStudentId } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const studentsQuery = useQuery({
    queryKey: ['students', 'supervised'],
    queryFn: () => profileService.listSupervisedStudents()
  });

  const journalsQuery = useQuery({
    queryKey: ['journals', 'supervision', activeStudentId],
    queryFn: () => journalsService.list({ studentId: activeStudentId, limit: 20 }),
    enabled: Boolean(activeStudentId)
  });

  const correctionsQuery = useQuery({
    queryKey: ['attendance', 'corrections', 'supervision', activeStudentId],
    queryFn: () => attendanceService.listCorrections(activeStudentId)
  });

  const approveJournalMutation = useMutation({
    mutationFn: (id: string) => journalsService.approve(id, 'Disetujui melalui panel pembimbing'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['journals'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Jurnal berhasil disetujui.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const reviewCorrectionMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      attendanceService.reviewCorrection(id, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Koreksi kehadiran berhasil ditinjau.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const assignMutation = useMutation({
    mutationFn: (payload: {
      studentId: string;
      instructorUserId?: string | null;
      teacherUserId?: string | null;
    }) =>
      profileService.assignSupervisors(payload.studentId, {
        instructorUserId: payload.instructorUserId,
        teacherUserId: payload.teacherUserId
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      toast.success('Penugasan pembimbing diperbarui.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  if (studentsQuery.isLoading) {
    return <LoadingState message="Memuat data peserta bimbingan..." />;
  }

  if (studentsQuery.isError || !studentsQuery.data) {
    return (
      <ErrorState
        message={getApiErrorMessage(studentsQuery.error)}
        onRetry={() => void studentsQuery.refetch()}
      />
    );
  }

  const { students, supervisors } = studentsQuery.data;
  const instructors = supervisors.filter((s) => s.role === 'INSTRUCTOR');
  const teachers = supervisors.filter((s) => s.role === 'TEACHER');

  const pendingJournals = (journalsQuery.data?.items ?? []).filter(
    (j) => j.status === 'COMPLETED' || j.status === 'REVIEW_REQUIRED'
  );
  const pendingCorrections = (correctionsQuery.data ?? []).filter((c) => c.status === 'PENDING');

  return (
    <PageContainer
      title="Panel Pembimbing & Monitoring PKL"
      description="Pantau kelengkapan jurnal, setujui kegiatan harian, dan tinjau pengajuan koreksi kehadiran murid bimbingan."
    >
      {/* Students Table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
          <Users className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            Daftar Peserta Bimbingan ({students.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Nama Peserta</th>
                <th className="px-5 py-3">Sekolah & Kelas</th>
                <th className="px-5 py-3">Dunia Kerja (IDUKA)</th>
                <th className="px-5 py-3">Jurnal / Hadir</th>
                {user?.role === 'ADMIN' && <th className="px-5 py-3">Penugasan Pembimbing</th>}
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((st) => {
                const isSelected = activeStudentId === st.id;
                return (
                  <tr
                    key={st.id}
                    className={isSelected ? 'bg-indigo-50/40' : 'hover:bg-slate-50/60'}
                  >
                    <td className="px-5 py-3 font-semibold text-slate-900">{st.fullName}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {st.schoolName || '-'} • {st.className || '-'}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">{st.companyName || '-'}</td>
                    <td className="px-5 py-3 text-xs font-medium text-slate-700">
                      {st._count.dailyJournals} jurnal • {st._count.attendances} absen
                    </td>
                    {user?.role === 'ADMIN' && (
                      <td className="px-5 py-3">
                        <div className="flex flex-col gap-1">
                          <select
                            aria-label={`Instruktur untuk ${st.fullName}`}
                            value={st.instructorUserId || ''}
                            onChange={(e) =>
                              assignMutation.mutate({
                                studentId: st.id,
                                instructorUserId: e.target.value || null
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                          >
                            <option value="">-- Instruktur --</option>
                            {instructors.map((ins) => (
                              <option key={ins.id} value={ins.id}>
                                {ins.name}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label={`Guru pembimbing untuk ${st.fullName}`}
                            value={st.teacherUserId || ''}
                            onChange={(e) =>
                              assignMutation.mutate({
                                studentId: st.id,
                                teacherUserId: e.target.value || null
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                          >
                            <option value="">-- Guru Pembimbing --</option>
                            {teachers.map((tch) => (
                              <option key={tch.id} value={tch.id}>
                                {tch.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                    )}
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveStudentId(st.id);
                          toast.info(`Memantau data PKL ${st.fullName}.`);
                        }}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {isSelected ? 'Sedang Dipantau' : 'Pantau'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Journals Approval */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Jurnal Menunggu Persetujuan ({pendingJournals.length})
          </h2>
          {pendingJournals.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              Tidak ada jurnal berstatus Selesai atau Perlu Diperiksa pada peserta terpilih.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {pendingJournals.map((j) => (
                <div key={j.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        {formatIndonesianDate(j.date, true)}
                      </span>
                      <JournalStatusBadge status={j.status} />
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                      {j.title || 'Kegiatan Harian'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigate(`/jurnal?date=${j.date}`)}
                      className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Detail
                    </button>
                    <button
                      type="button"
                      disabled={approveJournalMutation.isPending}
                      onClick={() => approveJournalMutation.mutate(j.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <BadgeCheck className="h-3.5 w-3.5" /> Setujui
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Pending Attendance Corrections */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Pengajuan Koreksi Kehadiran ({pendingCorrections.length})
          </h2>
          {pendingCorrections.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              Tidak ada pengajuan koreksi kehadiran yang menunggu peninjauan.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {pendingCorrections.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {c.student?.fullName} • {formatIndonesianDate(c.date, true)}
                      </span>
                      <AttendanceStatusBadge status={c.requestedStatus} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{c.reason}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={reviewCorrectionMutation.isPending}
                      onClick={() =>
                        reviewCorrectionMutation.mutate({ id: c.id, status: 'APPROVED' })
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" /> Setujui
                    </button>
                    <button
                      type="button"
                      disabled={reviewCorrectionMutation.isPending}
                      onClick={() =>
                        reviewCorrectionMutation.mutate({ id: c.id, status: 'REJECTED' })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <X className="h-3.5 w-3.5" /> Tolak
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PageContainer>
  );
}
