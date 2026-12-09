import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckSquare,
  Eye,
  ImagePlus,
  Loader2,
  Save,
  Square,
  Trash2
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getApiErrorMessage, resolveBackendAssetUrl } from '../../lib/apiClient';
import { getLocalIsoDate } from '../../lib/dateFormat';
import { activitiesService } from '../../services/activities.service';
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
  const { activeStudentId } = useAuth();
  const toast = useToast();

  const canEditBody = true;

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
        <div className="minimal-surface p-5">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Hubungkan Aktivitas Harian yang Sudah Tercatat
            </h3>
            <p className="text-xs text-zinc-400">
              Pilih satu atau beberapa aktivitas agar Form-5 terisi otomatis tanpa mengetik ulang.
            </p>
          </div>

          {allActivities.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-500">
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
                        ? 'border-[#6EA1FF]/60 bg-[#6EA1FF]/15 text-blue-100'
                        : 'border-white/[0.08] bg-[#101114] text-zinc-300 hover:border-white/20 hover:bg-[#191B20]'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#6EA1FF]" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{act.title}</p>
                      <p className="text-[11px] text-zinc-400">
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
      <div className="minimal-surface space-y-4 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="note-name" className="block text-xs font-semibold text-zinc-300">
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
              className="minimal-input mt-1"
            />
          </div>
          <div>
            <label htmlFor="note-date" className="block text-xs font-semibold text-zinc-300">
              Tanggal Kegiatan
            </label>
            <input
              id="note-date"
              type="date"
              disabled={!canEditBody}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="minimal-input mt-1"
            />
          </div>
        </div>

        <div>
          <label htmlFor="note-agenda" className="block text-xs font-semibold text-zinc-300">
            Agenda Kegiatan (Jadwal / Rencana Kegiatan)
          </label>
          <textarea
            id="note-agenda"
            rows={3}
            disabled={!canEditBody}
            value={agenda}
            onChange={(e) => setAgenda(e.target.value)}
            className="minimal-input mt-1"
          />
        </div>

        <div>
          <label htmlFor="note-impl" className="block text-xs font-semibold text-zinc-300">
            Pelaksanaan Kegiatan
          </label>
          <textarea
            id="note-impl"
            rows={3}
            disabled={!canEditBody}
            value={implementation}
            onChange={(e) => setImplementation(e.target.value)}
            className="minimal-input mt-1"
          />
        </div>

        <div>
          <label htmlFor="note-process" className="block text-xs font-semibold text-zinc-300">
            Uraian Proses Kerja
          </label>
          <textarea
            id="note-process"
            rows={4}
            disabled={!canEditBody}
            value={workProcess}
            onChange={(e) => setWorkProcess(e.target.value)}
            className="minimal-input mt-1"
          />
        </div>

        <div>
          <label htmlFor="note-result" className="block text-xs font-semibold text-zinc-300">
            Hasil Pekerjaan
          </label>
          <input
            id="note-result"
            type="text"
            disabled={!canEditBody}
            value={workResult}
            onChange={(e) => setWorkResult(e.target.value)}
            className="minimal-input mt-1"
          />
        </div>

        {/* Photo attachments */}
        <div>
          <p className="text-xs font-semibold text-zinc-300">Foto Kegiatan (Form-5)</p>
          {canEditBody && (
            <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-full border border-dashed border-[#6EA1FF]/50 bg-[#6EA1FF]/10 px-3.5 py-2 text-xs font-semibold text-[#6EA1FF] transition hover:bg-[#6EA1FF]/20">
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
                  className="bento-well overflow-hidden"
                >
                  <img
                    src={resolveBackendAssetUrl(att.url)}
                    alt={att.sanitizedName}
                    className="h-24 w-full object-cover"
                  />
                  <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] text-zinc-400">
                    <span className="truncate">{att.sanitizedName}</span>
                    {canEditBody && (
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((p) => p.id !== att.id))
                        }
                        aria-label={`Lepas foto ${att.sanitizedName}`}
                        className="text-rose-400 hover:text-rose-300"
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

        {/* Instructor Note Box Info (automatically kept empty for print/signing) */}
        <div className="bento-well p-4">
          <p className="block text-xs font-semibold text-zinc-200">
            Catatan Instruktur Dunia Kerja (Form-5 DOCX)
          </p>
          <p className="mt-1.5 text-sm text-zinc-400">
            Kolom Catatan Instruktur dan Paraf pada file DOCX otomatis dikosongkan agar siap diisi/diparaf pembimbing saat dicetak.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
          <button
            type="button"
            onClick={() => setShowDocPreview((s) => !s)}
            className="minimal-btn-secondary px-3.5 py-2 text-xs"
          >
            <Eye className="h-4 w-4" />
            {showDocPreview ? 'Tutup Preview Form-5' : 'Preview Dokumen Form-5'}
          </button>

          <div className="flex items-center gap-2">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="minimal-btn-secondary px-4 py-2 text-xs"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving || (!activityName.trim() && selectedActivityIds.length === 0)}
              className="minimal-btn-primary"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>{initialNote ? 'Perbarui Catatan' : 'Simpan Catatan Kegiatan'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Form-5 Preview Card */}
      {showDocPreview && (
        <div className="minimal-surface p-6">
          <p className="text-center text-sm font-semibold uppercase tracking-widest text-[#6EA1FF]">
            FORM-5 — CATATAN KEGIATAN PKL (PREVIEW)
          </p>
          <div className="mt-4 space-y-3 text-sm">
            <div className="bento-well p-3.5">
              <p className="text-[11px] font-semibold uppercase text-zinc-500">Nama Kegiatan</p>
              <p className="mt-1 font-semibold text-white">{activityName || '-'}</p>
            </div>
            <div className="bento-well p-3.5">
              <p className="text-[11px] font-semibold uppercase text-zinc-500">Agenda Kegiatan</p>
              <p className="mt-1 whitespace-pre-wrap text-zinc-200">{agenda || '-'}</p>
            </div>
            <div className="bento-well p-3.5">
              <p className="text-[11px] font-semibold uppercase text-zinc-500">
                Pelaksanaan Kegiatan & Uraian Proses Kerja
              </p>
              <p className="mt-1 whitespace-pre-wrap text-zinc-200">{implementation || '-'}</p>
              {workProcess && (
                <p className="mt-2 whitespace-pre-wrap text-zinc-300">{workProcess}</p>
              )}
              {workResult && (
                <p className="mt-2 text-zinc-200">
                  <strong>Hasil:</strong> {workResult}
                </p>
              )}
            </div>
            <div className="bento-well p-3.5">
              <p className="text-[11px] font-semibold uppercase text-zinc-500">Catatan Instruktur</p>
              <p className="mt-1 text-zinc-400">
                {instructorNote || '(Diisi oleh instruktur dunia kerja)'}
              </p>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
