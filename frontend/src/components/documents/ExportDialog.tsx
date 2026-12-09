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
    <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-bold text-slate-900">Download & Ekspor Dokumen Resmi</h3>
      <p className="mt-1 text-xs text-slate-600">
        File Microsoft Word (.docx) atau PDF dibuat otomatis dari catatanmu dengan format tabel resmi sekolah.
      </p>

      <div className="mt-4 flex flex-wrap gap-2.5">
        <button
          type="button"
          disabled={!canGenerate || isGenerating}
          onClick={() => onGenerate('DOCX')}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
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
          className="inline-flex items-center gap-2 rounded-xl border border-indigo-600 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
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
          className="mt-4 flex items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-medium text-indigo-900"
        >
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          <span>Sedang memproses dokumen resmi PKL di server... Mohon tunggu sebentar.</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => onGenerate('DOCX')}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Lagi
          </button>
        </div>
      )}

      {generatedDoc && generatedDoc.status === 'COMPLETED' && !isGenerating && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <div className="text-xs">
              <p className="font-bold text-emerald-950">Dokumen Siap Diunduh</p>
              <p className="text-emerald-800">
                {generatedDoc.fileName} ({generatedDoc.format})
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isDownloading}
            onClick={() => onDownload(generatedDoc)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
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
