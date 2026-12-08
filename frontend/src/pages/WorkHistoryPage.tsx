import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, Layers, Plus } from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { PageContainer } from '../components/common/PageContainer';
import { ProjectCard } from '../components/projects/ProjectCard';
import { WorkTemplateSelector } from '../components/templates/WorkTemplateSelector';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getApiErrorMessage } from '../lib/apiClient';
import { getLocalIsoDate } from '../lib/dateFormat';
import { projectsService } from '../services/projects.service';
import type { ProjectItem, ProjectStatus } from '../types/models';

export function WorkHistoryPage() {
  const { user, activeStudentId } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const canEdit = user?.role === 'STUDENT' || user?.role === 'ADMIN';
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | ''>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectItem | null>(null);
  const [deleting, setDeleting] = useState<ProjectItem | null>(null);
  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [workUnit, setWorkUnit] = useState('');
  const [startDate, setStartDate] = useState(getLocalIsoDate());
  const [status, setStatus] = useState<ProjectStatus>('ACTIVE');

  const projectsQuery = useQuery({
    queryKey: ['projects', statusFilter, activeStudentId],
    queryFn: () =>
      projectsService.list({
        status: statusFilter || undefined,
        studentId: activeStudentId
      })
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        return projectsService.update(editing.id, {
          name,
          description: description || null,
          workUnit: workUnit || null,
          startDate,
          status
        });
      }
      return projectsService.create(
        {
          name,
          description: description || null,
          workUnit: workUnit || null,
          startDate,
          status
        },
        activeStudentId
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      toast.success(editing ? 'Proyek berhasil diperbarui' : 'Proyek baru berhasil dibuat');
      closeModal();
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => projectsService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      toast.success('Proyek berhasil dihapus');
      setDeleting(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setWorkUnit('');
    setStartDate(getLocalIsoDate());
    setStatus('ACTIVE');
    setModalOpen(true);
  };

  const openEdit = (proj: ProjectItem) => {
    setEditing(proj);
    setName(proj.name);
    setDescription(proj.description || '');
    setWorkUnit(proj.workUnit || '');
    setStartDate(proj.startDate);
    setStatus(proj.status);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  return (
    <PageContainer
      title="Riwayat Pekerjaan & Proyek"
      description="Kelola proyek atau penugasan PKL yang berlangsung lebih dari satu hari serta template kegiatan."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTemplateDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Layers className="h-4 w-4 text-indigo-600" />
            Kelola Template Kegiatan
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Proyek Baru
            </button>
          )}
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {(['', 'ACTIVE', 'COMPLETED', 'ON_HOLD', 'ARCHIVED'] as const).map((st) => (
          <button
            key={st || 'ALL'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              statusFilter === st
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st === ''
              ? 'Semua'
              : st === 'ACTIVE'
                ? 'Aktif'
                : st === 'COMPLETED'
                  ? 'Selesai'
                  : st === 'ON_HOLD'
                    ? 'Ditunda'
                    : 'Diarsipkan'}
          </button>
        ))}
      </div>

      {projectsQuery.isLoading ? (
        <LoadingState message="Memuat daftar proyek pekerjaan..." />
      ) : projectsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(projectsQuery.error)}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : !projectsQuery.data || projectsQuery.data.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6 text-slate-400" />}
          title="Belum ada proyek pekerjaan"
          description="Buat proyek untuk mengelompokkan pekerjaan PKL yang berjalan selama beberapa hari."
          action={
            canEdit && (
              <button
                type="button"
                onClick={openCreate}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Buat Proyek Pertama
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projectsQuery.data.map((proj) => (
            <ProjectCard
              key={proj.id}
              project={proj}
              canEdit={canEdit}
              onEdit={openEdit}
              onDelete={setDeleting}
            />
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="proj-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 id="proj-modal-title" className="text-base font-bold text-slate-900">
              {editing ? 'Edit Proyek PKL' : 'Tambah Proyek PKL Baru'}
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="proj-name" className="block text-xs font-medium text-slate-700">
                  Nama Proyek
                </label>
                <input
                  id="proj-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Portal Layanan Pelanggan"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="proj-unit" className="block text-xs font-medium text-slate-700">
                  Unit Kerja / Divisi
                </label>
                <input
                  id="proj-unit"
                  type="text"
                  value={workUnit}
                  onChange={(e) => setWorkUnit(e.target.value)}
                  placeholder="Contoh: Pengembangan Frontend"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="proj-desc" className="block text-xs font-medium text-slate-700">
                  Deskripsi Proyek
                </label>
                <textarea
                  id="proj-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ringkasan tujuan dan lingkup proyek..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="proj-start" className="block text-xs font-medium text-slate-700">
                    Tanggal Mulai
                  </label>
                  <input
                    id="proj-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="proj-status" className="block text-xs font-medium text-slate-700">
                    Status Proyek
                  </label>
                  <select
                    id="proj-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="ACTIVE">Aktif</option>
                    <option value="COMPLETED">Selesai</option>
                    <option value="ON_HOLD">Ditunda</option>
                    <option value="ARCHIVED">Diarsipkan</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={name.trim().length < 2 || saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Proyek'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Hapus Proyek?"
        description={`Proyek "${deleting?.name}" akan dihapus. Aktivitas harian yang sudah tercatat tetap aman.`}
        confirmLabel="Ya, Hapus"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />

      <WorkTemplateSelector
        open={templateDrawerOpen}
        onClose={() => setTemplateDrawerOpen(false)}
        onSelect={(tpl) => toast.info(`Template "${tpl.name}" siap dipilih di halaman Jurnal Harian.`)}
      />
    </PageContainer>
  );
}
