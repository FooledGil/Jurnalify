import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileDown,
  HelpCircle,
  Loader2,
  RotateCcw,
  Save,
  Sparkles
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { animatePanelReveal } from '../../lib/animations';
import type { JournalStatus, Role } from '../../types/models';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { JournalStatusBadge } from '../common/JournalStatusBadge';

export interface JournalPreviewFields {
  title: string;
  workUnit: string;
  agendaText: string;
  implementation: string;
  workResult: string;
  journalNotes: string;
}

interface JournalPreviewProps {
  status: JournalStatus;
  rawNoteReference: string;
  fields: JournalPreviewFields;
  onChangeField: (key: keyof JournalPreviewFields, value: string) => void;
  clarificationQuestions?: string[];
  missingInformation?: string[];
  onRegenerateWithClarifications?: (answers: Array<{ question: string; answer: string }>) => void;
  isGenerating?: boolean;
  isSaving?: boolean;
  isCompleting?: boolean;
  isApproving?: boolean;
  isRevising?: boolean;
  onSaveDraft: () => void;
  onComplete?: () => void;
  onRevise?: (reason: string) => void;
  onApprove?: (instructorNote: string) => void;
  userRole: Role;
  existingInstructorNote?: string | null;
  disclaimer?: string | null;
}

export function JournalPreview({
  status,
  rawNoteReference,
  fields,
  onChangeField,
  clarificationQuestions = [],
  missingInformation = [],
  onRegenerateWithClarifications,
  isGenerating = false,
  isSaving = false,
  isCompleting = false,
  isRevising = false,
  onSaveDraft,
  onComplete,
  onRevise,
  disclaimer
}: JournalPreviewProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [clarificationMap, setClarificationMap] = useState<Record<number, string>>({});
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  useEffect(() => {
    animatePanelReveal(panelRef.current);
  }, []);

  const isCompletedOrApproved = status === 'COMPLETED' || status === 'APPROVED';

  const handleSubmitClarification = () => {
    if (!onRegenerateWithClarifications) return;
    const answers = clarificationQuestions
      .map((q, idx) => ({ question: q, answer: (clarificationMap[idx] || '').trim() }))
      .filter((item) => item.answer.length > 0);
    if (answers.length === 0) return;
    onRegenerateWithClarifications(answers);
  };

  return (
    <div
      ref={panelRef}
      className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Draf Siap Masuk Tabel DOCX (Form-4)
            </h3>
            <p className="text-xs text-slate-500">
              Periksa dan edit judul, unit kerja, serta uraian yang akan dicetak ke Microsoft Word.
            </p>
          </div>
        </div>
        <JournalStatusBadge status={status} />
      </div>

      {/* Warning disclaimer required by spec */}
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <p>
          {disclaimer ||
            'Hasil AI perlu diperiksa kembali sebelum digunakan sebagai jurnal resmi PKL. Catatan asli Anda tetap tersimpan sebagai referensi.'}
        </p>
      </div>

      {isGenerating ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-700">
            Menyusun kalimat jurnal formal dari catatan kegiatanmu...
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Pinned Original Student Raw Note */}
          {rawNoteReference.trim() && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Catatan Asli Murid (Referensi Terjaga)
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{rawNoteReference}</p>
            </div>
          )}

          {/* Clarification Questions if AI needs more actual context */}
          {(clarificationQuestions.length > 0 || missingInformation.length > 0) &&
            onRegenerateWithClarifications && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-indigo-950">
                  <HelpCircle className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  <span>Klarifikasi Tambahan (Opsional)</span>
                </div>
                {missingInformation.length > 0 && (
                  <ul className="mt-1.5 list-disc pl-5 text-xs text-indigo-800">
                    {missingInformation.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 space-y-2.5">
                  {clarificationQuestions.map((q, idx) => (
                    <div key={idx}>
                      <label
                        htmlFor={`clarify-${idx}`}
                        className="block text-xs font-medium text-slate-800"
                      >
                        {q}
                      </label>
                      <input
                        id={`clarify-${idx}`}
                        type="text"
                        value={clarificationMap[idx] || ''}
                        onChange={(e) =>
                          setClarificationMap((prev) => ({ ...prev, [idx]: e.target.value }))
                        }
                        placeholder="Jawab singkat sesuai pekerjaanmu..."
                        className="mt-1 w-full rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={handleSubmitClarification}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Perbarui Draf dengan Jawaban
                  </button>
                </div>
              </div>
            )}

          {/* Core 3 DOCX Form-4 Fields */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pv-title" className="block text-xs font-semibold text-slate-700">
                Judul Kegiatan
              </label>
              <input
                id="pv-title"
                type="text"
                value={fields.title}
                onChange={(e) => onChangeField('title', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="pv-unit" className="block text-xs font-semibold text-slate-700">
                Unit Kerja / Pekerjaan (Kolom DOCX)
              </label>
              <input
                id="pv-unit"
                type="text"
                value={fields.workUnit}
                onChange={(e) => onChangeField('workUnit', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pv-impl" className="block text-xs font-semibold text-slate-700">
              Uraian Kegiatan untuk Tabel DOCX (Form-4)
            </label>
            <textarea
              id="pv-impl"
              rows={3}
              value={fields.implementation}
              onChange={(e) => {
                onChangeField('implementation', e.target.value);
                onChangeField('journalNotes', e.target.value);
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Progressive Disclosure for Agenda & Work Result */}
          <div>
            <button
              type="button"
              onClick={() => setShowOptionalDetails((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              {showOptionalDetails ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {showOptionalDetails
                  ? 'Sembunyikan Detail Agenda & Hasil Pekerjaan'
                  : 'Tampilkan Detail Agenda & Hasil Pekerjaan (Opsional)'}
              </span>
            </button>

            {showOptionalDetails && (
              <div className="mt-3 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pv-agenda" className="block text-xs font-semibold text-slate-700">
                    Agenda Kegiatan (satu poin per baris)
                  </label>
                  <textarea
                    id="pv-agenda"
                    rows={3}
                    value={fields.agendaText}
                    onChange={(e) => onChangeField('agendaText', e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pv-result" className="block text-xs font-semibold text-slate-700">
                    Hasil Pekerjaan
                  </label>
                  <textarea
                    id="pv-result"
                    rows={3}
                    value={fields.workResult}
                    onChange={(e) => onChangeField('workResult', e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSaving || isCompleting}
                onClick={onSaveDraft}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Simpan Draf</span>
              </button>

              {onComplete && !isCompletedOrApproved && (
                <button
                  type="button"
                  disabled={isSaving || isCompleting}
                  onClick={() => setConfirmCompleteOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Tandai Jurnal Selesai</span>
                </button>
              )}

              {onRevise && isCompletedOrApproved && (
                <button
                  type="button"
                  disabled={isRevising}
                  onClick={() => onRevise('Edit ulang oleh murid')}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>{isRevising ? 'Membuka...' : 'Edit Ulang'}</span>
                </button>
              )}
            </div>

            <Link
              to="/dokumen"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              <span>Download DOCX</span>
            </Link>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmCompleteOpen}
        variant="primary"
        title="Selesaikan Jurnal Harian?"
        description="Pastikan seluruh isi jurnal sudah sesuai dengan pekerjaan aktualmu hari ini sebelum menandainya sebagai Selesai."
        confirmLabel="Ya, Tandai Selesai"
        isLoading={isCompleting}
        onCancel={() => setConfirmCompleteOpen(false)}
        onConfirm={() => {
          onComplete?.();
          setConfirmCompleteOpen(false);
        }}
      />
    </div>
  );
}
