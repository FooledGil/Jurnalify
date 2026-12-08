import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileDown, FileText, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { PageContainer } from '../components/common/PageContainer';
import {
  ActivityNoteEditor,
  ActivityNoteFormValues
} from '../components/notes/ActivityNoteEditor';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getApiErrorMessage } from '../lib/apiClient';
import { activityNotesService } from '../services/activityNotes.service';
import type { ActivityNoteItem } from '../types/models';

export function ActivityNotesPage() {
  const { user, activeStudentId } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<'list' | 'form'>('list');
  const [editingNote, setEditingNote] = useState<ActivityNoteItem | null>(null);
  const [deletingNote, setDeletingNote] = useState<ActivityNoteItem | null>(null);

  const canCreate = user?.role === 'STUDENT' || user?.role === 'ADMIN';

  const notesQuery = useQuery({
    queryKey: ['activity-notes', activeStudentId],
    queryFn: () => activityNotesService.list(activeStudentId)
  });

  const saveMutation = useMutation({
    mutationFn: async (values: ActivityNoteFormValues) => {
      const payload = {
        date: values.date,
        activityIds: values.activityIds,
        activityName: values.activityName,
        agenda: values.agenda,
        implementation: values.implementation,
        workProcess: values.workProcess,
        workResult: values.workResult || null,
        attachmentIds: values.attachmentIds,
        ...(user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN'
          ? { instructorNote: values.instructorNote || null }
          : {})
      };

      if (editingNote) {
        return activityNotesService.update(editingNote.id, payload);
      }
      return activityNotesService.create(payload, activeStudentId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['activity-notes'] });
      toast.success(
        editingNote ? 'Catatan kegiatan diperbarui.' : 'Catatan kegiatan Form-5 berhasil disimpan.'
      );
      setMode('list');
      setEditingNote(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => activityNotesService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['activity-notes'] });
      toast.success('Catatan kegiatan dihapus.');
      setDeletingNote(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <PageContainer
      title="Catatan Kegiatan PKL (Form-5)"
      description="Susun uraian terperinci beserta foto kegiatan langsung dari aktivitas harian yang sudah tercatat."
      actions={
        mode === 'list' && canCreate ? (
          <button
            type="button"
            onClick={() => {
              setEditingNote(null);
              setMode('form');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Buat Catatan Kegiatan
          </button>
        ) : mode === 'form' ? (
          <button
            type="button"
            onClick={() => {
              setMode('list');
              setEditingNote(null);
            }}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Kembali ke Daftar
          </button>
        ) : undefined
      }
    >
      {mode === 'form' ? (
        <ActivityNoteEditor
          initialNote={editingNote}
          isSaving={saveMutation.isPending}
          onSave={(vals) => saveMutation.mutate(vals)}
          onCancel={() => {
            setMode('list');
            setEditingNote(null);
          }}
        />
      ) : notesQuery.isLoading ? (
        <LoadingState message="Memuat daftar catatan kegiatan..." />
      ) : notesQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(notesQuery.error)}
          onRetry={() => void notesQuery.refetch()}
        />
      ) : !notesQuery.data || notesQuery.data.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6 text-slate-400" />}
          title="Belum ada catatan kegiatan Form-5"
          description="Buat catatan kegiatan dari aktivitas harianmu tanpa harus mengetik ulang pekerjaan yang sama."
          action={
            canCreate && (
              <button
                type="button"
                onClick={() => {
                  setEditingNote(null);
                  setMode('form');
                }}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Buat Catatan Pertama
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {notesQuery.data.map((note) => (
            <article
              key={note.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      {note.formattedDate || note.date}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        note.status === 'REVIEWED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {note.status === 'REVIEWED'
                        ? 'Ditinjau Instruktur'
                        : note.status === 'FINALIZED'
                          ? 'Final'
                          : 'Draf'}
                    </span>
                    {note.linkedActivities.length > 0 && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                        {note.linkedActivities.length} aktivitas terhubung
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{note.activityName}</h3>
                  <p className="line-clamp-2 text-sm text-slate-600">{note.implementation}</p>
                  {note.instructorNote && (
                    <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900">
                      <strong>Catatan Instruktur:</strong> {note.instructorNote}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/dokumen?type=ACTIVITY_NOTE&noteId=${note.id}`)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Ekspor
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNote(note);
                      setMode('form');
                    }}
                    className="rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    {user?.role === 'INSTRUCTOR' ? 'Beri Catatan Instruktur' : 'Lihat / Edit'}
                  </button>
                  {canCreate && (
                    <button
                      type="button"
                      onClick={() => setDeletingNote(note)}
                      aria-label={`Hapus catatan ${note.activityName}`}
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingNote)}
        title="Hapus Catatan Kegiatan?"
        description={`Catatan "${deletingNote?.activityName}" akan dihapus. Aktivitas harian aslinya tetap tersimpan.`}
        confirmLabel="Ya, Hapus"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeletingNote(null)}
        onConfirm={() => deletingNote && deleteMutation.mutate(deletingNote.id)}
      />
    </PageContainer>
  );
}
