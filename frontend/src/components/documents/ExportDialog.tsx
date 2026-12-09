import { AlertCircle, CheckCircle2, Download, Loader2, RefreshCw } from 'lucide-react';
import type { DocumentFormat, GeneratedDocumentItem } from '../../types/models';

interface ExportDialogProps {
  canGenerate: boolean;
  isGenerating: boolean;
  isDownloading: boolean;
  generatedDoc: GeneratedDocumentItem | null;
  errorMessage: string | null;
  onGenerate: (format: DocumentFormat) => void;
  onDownload: (doc: GeneratedDocumentItem) => void;
}

export function ExportDialog({
  canGenerate,
  isGenerating,
  isDownloading,
  generatedDoc,
  errorMessage,
  onGenerate,
  onDownload
}: ExportDialogProps) {
  return (
    <div data-gsap-stagger className="minimal-surface p-5 sm:p-6">
      <h3 className="text-sm font-semibold tracking-tight text-white">
        Download & Ekspor Dokumen Resmi
      </h3>
      <p className="mt-1 text-xs text-zinc-400">
        File Microsoft Word (.docx) atau PDF dibuat otomatis dari catatanmu dengan format tabel resmi sekolah.
      </p>

      <div className="mt-4 flex flex-wrap gap-2.5">
        <button
          type="button"
          disabled={!canGenerate || isGenerating}
          onClick={() => onGenerate('DOCX')}
          className="minimal-btn-primary"
        >
          {isGenerating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Download Dokumen DOCX (Word)</span>
        </button>

        <button
          type="button"
          disabled={!canGenerate || isGenerating}
          onClick={() => onGenerate('PDF')}
          className="minimal-btn-secondary"
        >
          {isGenerating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Buat Dokumen PDF</span>
        </button>
      </div>

      {isGenerating && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#6EA1FF]/30 bg-[#6EA1FF]/10 px-4 py-3 text-xs font-medium text-blue-200"
        >
          <Loader2 className="h-4 w-4 animate-spin text-[#6EA1FF]" />
          <span>Sedang memproses dokumen resmi PKL di server... Mohon tunggu sebentar.</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => onGenerate('DOCX')}
            className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-500"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Lagi
          </button>
        </div>
      )}

      {generatedDoc && generatedDoc.status === 'COMPLETED' && !isGenerating && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#38D399]/30 bg-[#38D399]/10 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-[#38D399]" />
            <div className="text-xs">
              <p className="font-semibold text-white">Dokumen Siap Diunduh</p>
              <p className="text-[#38D399]">
                {generatedDoc.fileName} ({generatedDoc.format})
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isDownloading}
            onClick={() => onDownload(generatedDoc)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#38D399] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-300 disabled:opacity-60"
          >
            {isDownloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Unduh File ({generatedDoc.format})</span>
          </button>
        </div>
      )}
    </div>
  );
}
