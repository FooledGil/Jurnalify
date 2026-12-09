import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileDown,
  Loader2,
  RotateCcw,
  Save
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
}

export function JournalPreview({
  status,
  rawNoteReference,
  fields,
  onChangeField,
  isSaving = false,
  isCompleting = false,
  isRevising = false,
  onSaveDraft,
  onComplete,
  onRevise
}: JournalPreviewProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  useEffect(() => {
    animatePanelReveal(panelRef.current);
  }, []);

  const isCompletedOrApproved = status === 'COMPLETED' || status === 'APPROVED';

  return (
    <div
      ref={panelRef}
      className="minimal-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-100 text-indigo-600">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-semibold tracking-tight text-zinc-950">
              Preview & Editor Tabel DOCX (Form-4)
            </h3>
            <p className="text-xs text-zinc-500">
              Sesuaikan judul, unit kerja, dan uraian kegiatan sebelum dicetak ke file Microsoft Word.
            </p>
          </div>
        </div>
        <JournalStatusBadge status={status} />
      </div>

      <div className="mt-4 space-y-4">
        {/* Pinned Original Student Raw Note */}
        {rawNoteReference.trim() && (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              Catatan Kegiatan Harian
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700">{rawNoteReference}</p>
          </div>
        )}

        {/* Core 3 DOCX Form-4 Fields */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pv-title" className="block text-xs font-semibold text-zinc-700">
              Judul Kegiatan
            </label>
            <input
              id="pv-title"
              type="text"
              value={fields.title}
              onChange={(e) => onChangeField('title', e.target.value)}
              placeholder="Contoh: Pengembangan Komponen Navigasi React"
              className="minimal-input mt-1"
            />
          </div>
          <div>
            <label htmlFor="pv-unit" className="block text-xs font-semibold text-zinc-700">
              Unit Kerja / Pekerjaan (Kolom DOCX)
            </label>
            <input
              id="pv-unit"
              type="text"
              value={fields.workUnit}
              onChange={(e) => onChangeField('workUnit', e.target.value)}
              placeholder="Contoh: Pengembangan Antarmuka"
              className="minimal-input mt-1"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pv-impl" className="block text-xs font-semibold text-zinc-700">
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
            placeholder="Tuliskan uraian formal yang akan tampil pada kolom Catatan di Form-4..."
            className="minimal-input mt-1"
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
            <div className="mt-3 grid gap-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pv-agenda" className="block text-xs font-semibold text-zinc-700">
                  Agenda Kegiatan (satu poin per baris)
                </label>
                <textarea
                  id="pv-agenda"
                  rows={3}
                  value={fields.agendaText}
                  onChange={(e) => onChangeField('agendaText', e.target.value)}
                  className="minimal-input mt-1 bg-white"
                />
              </div>
              <div>
                <label htmlFor="pv-result" className="block text-xs font-semibold text-zinc-700">
                  Hasil Pekerjaan
                </label>
                <textarea
                  id="pv-result"
                  rows={3}
                  value={fields.workResult}
                  onChange={(e) => onChangeField('workResult', e.target.value)}
                  className="minimal-input mt-1 bg-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isSaving || isCompleting}
              onClick={onSaveDraft}
              className="minimal-btn-secondary"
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
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
          >
            <FileDown className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>Download DOCX</span>
          </Link>
        </div>
      </div>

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
