import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CheckSquare,
  Eye,
  ImagePlus,
  Loader2,
  Save,
  Sparkles,
  Square,
  Trash2
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getApiErrorMessage, resolveBackendAssetUrl } from '../../lib/apiClient';
import { getLocalIsoDate } from '../../lib/dateFormat';
import { activitiesService } from '../../services/activities.service';
import { aiService } from '../../services/ai.service';
import { attachmentsService } from '../../services/attachments.service';
import type { ActivityNoteItem, AttachmentItem } from '../../types/models';

export interface ActivityNoteFormValues {
  date: string;
  activityIds: string[];
  activityName: string;
  agenda: string;
  implementation: string;
  workProcess: string;
  workResult: string;
  instructorNote: string;
  attachmentIds: string[];
}

interface ActivityNoteEditorProps {
  initialNote?: ActivityNoteItem | null;
  isSaving: boolean;
  onSave: (values: ActivityNoteFormValues) => void;
  onCancel?: () => void;
}

export function ActivityNoteEditor({
  initialNote,
  isSaving,
  onSave,
  onCancel
}: ActivityNoteEditorProps) {
  const { user, activeStudentId } = useAuth();
  const toast = useToast();

  const canEditInstructorNote = user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN';
  const canEditBody = user?.role === 'STUDENT' || user?.role === 'ADMIN';

  const [date, setDate] = useState(initialNote?.date || getLocalIsoDate());
  const [selectedActivityIds, setSelectedActivityIds] = useState<string[]>(
    initialNote?.linkedActivities?.map((a) => a.id) ?? []
  );
  const [activityName, setActivityName] = useState(initialNote?.activityName || '');
  const [agenda, setAgenda] = useState(initialNote?.agenda || '');
  const [implementation, setImplementation] = useState(initialNote?.implementation || '');
  const [workProcess, setWorkProcess] = useState(initialNote?.workProcess || '');
  const [workResult, setWorkResult] = useState(initialNote?.workResult || '');
  const [instructorNote, setInstructorNote] = useState(initialNote?.instructorNote || '');
  const [attachments, setAttachments] = useState<AttachmentItem[]>(initialNote?.attachments ?? []);
  const [showDocPreview, setShowDocPreview] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setDate(initialNote?.date || getLocalIsoDate());
    setSelectedActivityIds(initialNote?.linkedActivities?.map((a) => a.id) ?? []);
    setActivityName(initialNote?.activityName || '');
    setAgenda(initialNote?.agenda || '');
    setImplementation(initialNote?.implementation || '');
    setWorkProcess(initialNote?.workProcess || '');
    setWorkResult(initialNote?.workResult || '');
    setInstructorNote(initialNote?.instructorNote || '');
    setAttachments(initialNote?.attachments ?? []);
  }, [initialNote]);

  const activitiesQuery = useQuery({
    queryKey: ['activities', 'for-note', activeStudentId],
    queryFn: () => activitiesService.list({ studentId: activeStudentId, limit: 40 })
  });

  const allActivities = activitiesQuery.data?.items ?? [];

  const toggleActivityLink = (actId: string) => {
    const next = selectedActivityIds.includes(actId)
      ? selectedActivityIds.filter((id) => id !== actId)
      : [...selectedActivityIds, actId];
    setSelectedActivityIds(next);

    // Auto-populate Form-5 fields cleanly from selected activities without forcing retyping
    const chosen = allActivities.filter((a) => next.includes(a.id));
    if (chosen.length > 0 && !initialNote) {
      setDate(chosen[0].date);
      setActivityName(chosen.map((c) => c.title).filter(Boolean).join(' & '));
      setAgenda(
        chosen
          .flatMap((c) =>
            Array.isArray(c.agenda) && c.agenda.length > 0 ? c.agenda : [c.title || c.rawNote]
          )
          .map((line, i) => `${i + 1}. ${line}`)
          .join('\n')
      );
      setImplementation(
        chosen
          .map((c) => c.implementation || c.structuredNote || c.rawNote)
          .filter(Boolean)
          .join('\n')
      );
      setWorkProcess(
        chosen
          .map((c, idx) => `Tahap ${idx + 1} (${c.date}): ${c.structuredNote || c.rawNote}`)
          .join('\n')
      );
      setWorkResult(chosen.map((c) => c.workResult).filter(Boolean).join('; '));

      const linkedPhotos = chosen.flatMap((c) => c.attachments ?? []);
      if (linkedPhotos.length > 0) {
        const merged = new Map<string, AttachmentItem>();
        [...attachments, ...linkedPhotos].forEach((p) => merged.set(p.id, p));
        setAttachments(Array.from(merged.values()));
      }
    }
  };

  const aiGenerateMutation = useMutation({
    mutationFn: async () => {
      const chosen = allActivities.filter((a) => selectedActivityIds.includes(a.id));
      const rawNotes =
        chosen.length > 0
          ? chosen.map((c) => c.rawNote)
          : [implementation || activityName].filter((s) => s.trim().length > 1);
      if (rawNotes.length === 0) {
        throw new Error('Pilih minimal satu aktivitas atau tulis ringkasan pelaksanaan terlebih dahulu.');
      }
      return aiService.generateActivityNote({
        rawNotes,
        activityTitle: activityName || undefined,
        knownWorkResult: workResult || undefined
      });
    },
    onSuccess: (res) => {
      setActivityName(res.activity_name);
      setAgenda(res.agenda);
      setImplementation(res.implementation);
      setWorkProcess(res.work_process);
      if (res.work_result) setWorkResult(res.work_result);
      toast.success('Uraian catatan kegiatan disusun dari aktivitas tercatat.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await attachmentsService.upload(file, {
        activityNoteId: initialNote?.id,
        studentId: activeStudentId
      });
      setAttachments((prev) => [...prev, uploaded]);
      toast.success('Foto kegiatan berhasil diunggah.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      date,
      activityIds: selectedActivityIds,
      activityName,
      agenda,
      implementation,
      workProcess,
      workResult,
      instructorNote,
      attachmentIds: attachments.map((a) => a.id)
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Link existing activities */}
      {canEditBody && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Hubungkan Aktivitas Harian yang Sudah Tercatat
              </h3>
              <p className="text-xs text-slate-500">
                Pilih satu atau beberapa aktivitas agar Form-5 terisi otomatis tanpa mengetik ulang.
              </p>
            </div>
            <button
              type="button"
              disabled={aiGenerateMutation.isPending}
              onClick={() => aiGenerateMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
            >
              {aiGenerateMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Susun Uraian dengan AI
            </button>
          </div>

          {allActivities.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              Belum ada aktivitas harian tercatat. Anda tetap dapat mengisi form di bawah secara manual.
            </p>
          ) : (
            <div className="mt-3 grid max-h-52 gap-2 overflow-y-auto sm:grid-cols-2">
              {allActivities.map((act) => {
                const checked = selectedActivityIds.includes(act.id);
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => toggleActivityLink(act.id)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                      checked
                        ? 'border-indigo-400 bg-indigo-50/70 text-indigo-950'
                        : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{act.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {act.formattedDate || act.date}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Main Form-5 Editor */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="note-name" className="block text-xs font-semibold text-slate-700">
              Nama Kegiatan
            </label>
            <input
              id="note-name"
              type="text"
              required
              disabled={!canEditBody}
              value={activityName}
              onChange={(e) => setActivityName(e.target.value)}
              placeholder="Contoh: Pembuatan Komponen Tabel Riwayat Pesanan"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label htmlFor="note-date" className="block text-xs font-semibold text-slate-700">
              Tanggal Kegiatan
            </label>
            <input
              id="note-date"
              type="date"
              disabled={!canEditBody}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
        </div>

        <div>
          <label htmlFor="note-agenda" className="block text-xs font-semibold text-slate-700">
            Agenda Kegiatan (Jadwal / Rencana Kegiatan)
          </label>
          <textarea
            id="note-agenda"
            rows={3}
            disabled={!canEditBody}
            value={agenda}
            onChange={(e) => setAgenda(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
          />
        </div>

        <div>
          <label htmlFor="note-impl" className="block text-xs font-semibold text-slate-700">
            Pelaksanaan Kegiatan
          </label>
          <textarea
            id="note-impl"
            rows={3}
            disabled={!canEditBody}
            value={implementation}
            onChange={(e) => setImplementation(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
          />
        </div>

        <div>
          <label htmlFor="note-process" className="block text-xs font-semibold text-slate-700">
            Uraian Proses Kerja
          </label>
          <textarea
            id="note-process"
            rows={4}
            disabled={!canEditBody}
            value={workProcess}
            onChange={(e) => setWorkProcess(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
          />
        </div>

        <div>
          <label htmlFor="note-result" className="block text-xs font-semibold text-slate-700">
            Hasil Pekerjaan
          </label>
          <input
            id="note-result"
            type="text"
            disabled={!canEditBody}
            value={workResult}
            onChange={(e) => setWorkResult(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
          />
        </div>

        {/* Photo attachments */}
        <div>
          <p className="text-xs font-semibold text-slate-700">Foto Kegiatan (Form-5)</p>
          {canEditBody && (
            <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
              <span>{uploading ? 'Mengunggah...' : 'Tambah Foto Kegiatan'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg"
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleUpload(file);
                  e.target.value = '';
                }}
              />
            </label>
          )}
          {attachments.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                >
                  <img
                    src={resolveBackendAssetUrl(att.url)}
                    alt={att.sanitizedName}
                    className="h-24 w-full object-cover"
                  />
                  <div className="flex items-center justify-between px-2 py-1 text-[11px] text-slate-600">
                    <span className="truncate">{att.sanitizedName}</span>
                    {canEditBody && (
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((p) => p.id !== att.id))
                        }
                        aria-label={`Lepas foto ${att.sanitizedName}`}
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Instructor Note — STRICTLY editable ONLY by INSTRUCTOR / ADMIN */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <label
            htmlFor="note-instructor"
            className="block text-xs font-semibold text-slate-800"
          >
            Catatan Instruktur Dunia Kerja
          </label>
          {canEditInstructorNote ? (
            <textarea
              id="note-instructor"
              rows={2}
              value={instructorNote}
              onChange={(e) => setInstructorNote(e.target.value)}
              placeholder="Tuliskan catatan evaluasi instruktur untuk kegiatan ini..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          ) : (
            <p className="mt-1.5 text-sm text-slate-600">
              {instructorNote.trim()
                ? instructorNote
                : 'Belum ada catatan instruktur. Bagian ini hanya dapat diisi oleh instruktur dunia kerja yang berwenang.'}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setShowDocPreview((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Eye className="h-4 w-4" />
            {showDocPreview ? 'Tutup Preview Form-5' : 'Preview Dokumen Form-5'}
          </button>

          <div className="flex items-center gap-2">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving || (!activityName.trim() && selectedActivityIds.length === 0)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>{initialNote ? 'Perbarui Catatan' : 'Simpan Catatan Kegiatan'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Form-5 Preview Card */}
      {showDocPreview && (
        <div className="rounded-2xl border-2 border-slate-300 bg-white p-6 shadow-sm">
          <p className="text-center text-sm font-bold uppercase tracking-wide text-slate-900">
            FORM-5 — CATATAN KEGIATAN PKL (PREVIEW)
          </p>
          <div className="mt-4 space-y-3 text-sm">
            <div className="rounded-lg border border-slate-800 p-3">
              <p className="text-xs font-bold uppercase text-slate-500">Nama Kegiatan</p>
              <p className="mt-1 font-semibold text-slate-900">{activityName || '-'}</p>
            </div>
            <div className="rounded-lg border border-slate-800 p-3">
              <p className="text-xs font-bold uppercase text-slate-500">Agenda Kegiatan</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-800">{agenda || '-'}</p>
            </div>
            <div className="rounded-lg border border-slate-800 p-3">
              <p className="text-xs font-bold uppercase text-slate-500">
                Pelaksanaan Kegiatan & Uraian Proses Kerja
              </p>
              <p className="mt-1 whitespace-pre-wrap text-slate-800">{implementation || '-'}</p>
              {workProcess && (
                <p className="mt-2 whitespace-pre-wrap text-slate-700">{workProcess}</p>
              )}
              {workResult && (
                <p className="mt-2 text-slate-800">
                  <strong>Hasil:</strong> {workResult}
                </p>
              )}
            </div>
            <div className="rounded-lg border border-slate-800 p-3">
              <p className="text-xs font-bold uppercase text-slate-500">Catatan Instruktur</p>
              <p className="mt-1 text-slate-700">
                {instructorNote || '(Diisi oleh instruktur dunia kerja)'}
              </p>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
