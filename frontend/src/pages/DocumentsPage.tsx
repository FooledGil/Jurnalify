import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { PageContainer } from '../components/common/PageContainer';
import { DocumentPreview } from '../components/documents/DocumentPreview';
import { ExportDialog } from '../components/documents/ExportDialog';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getApiErrorMessage } from '../lib/apiClient';
import { getLocalIsoDate, getMonthNameId } from '../lib/dateFormat';
import { documentsService } from '../services/documents.service';
import type { DocumentFormat, DocumentType, GeneratedDocumentItem } from '../types/models';

export function DocumentsPage() {
  const { user, activeStudentId } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const todayIso = getLocalIsoDate();
  const [initYear, initMonth] = todayIso.split('-').map(Number);
  const monthDefaultStart = `${initYear}-${String(initMonth).padStart(2, '0')}-01`;
  const profilePklStart = user?.studentProfile?.pklStartDate;
  const smartDefaultStart =
    profilePklStart && profilePklStart > monthDefaultStart && profilePklStart <= todayIso
      ? profilePklStart
      : monthDefaultStart;

  const [selectedType, setSelectedType] = useState<DocumentType>(
    (searchParams.get('type') as DocumentType) || 'COMPLETE_BUNDLE'
  );
  const [filterMode, setFilterMode] = useState<'month' | 'range' | 'pkl_period'>('month');
  const [month, setMonth] = useState(initMonth);
  const [year, setYear] = useState(initYear);
  const [startDate, setStartDate] = useState(smartDefaultStart);
  const [endDate, setEndDate] = useState(todayIso);
  const [includeDrafts, setIncludeDrafts] = useState(true);
  const activityNoteId = searchParams.get('noteId') || undefined;

  const [lastGeneratedDoc, setLastGeneratedDoc] = useState<GeneratedDocumentItem | null>(null);
  const [genError, setGenError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const filterPayload = {
    type: selectedType,
    studentId: activeStudentId,
    includeDraftJournals: includeDrafts,
    activityNoteId: selectedType === 'ACTIVITY_NOTE' ? activityNoteId : undefined,
    ...(filterMode === 'month' ? { month, year } : {}),
    ...(filterMode === 'range' ? { startDate, endDate } : {}),
    ...(filterMode === 'pkl_period' ? { usePklPeriod: true } : {})
  };

  const templatesQuery = useQuery({
    queryKey: ['documents', 'templates'],
    queryFn: () => documentsService.getTemplates()
  });

  const previewQuery = useQuery({
    queryKey: ['documents', 'preview', filterPayload],
    queryFn: () => documentsService.preview(filterPayload)
  });

  const historyQuery = useQuery({
    queryKey: ['documents', 'history', activeStudentId],
    queryFn: () => documentsService.history({ studentId: activeStudentId, limit: 15 })
  });

  const generateMutation = useMutation({
    mutationFn: (format: DocumentFormat) => {
      setGenError(null);
      return documentsService.generate({ ...filterPayload, format });
    },
    onSuccess: (doc) => {
      setLastGeneratedDoc(doc);
      void queryClient.invalidateQueries({ queryKey: ['documents', 'history'] });
      toast.success(`Dokumen ${doc.format} berhasil dibuat dan mulai diunduh.`);
      void handleDownload(doc);
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err);
      setGenError(msg);
      toast.error(msg);
    }
  });

  const handleDownload = async (doc: GeneratedDocumentItem) => {
    setDownloadingId(doc.id);
    try {
      await documentsService.downloadFile(doc.id, doc.fileName || `dokumen-pkl.${doc.format.toLowerCase()}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh file dokumen.'));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <PageContainer
      title="Download Dokumen Jurnal PKL (DOCX & PDF)"
      description="Hasilkan file Microsoft Word (.docx) resmi siap edit & cetak tanpa perlu merapikan tabel manual."
    >
      {/* Document Type Selection Cards */}
      {templatesQuery.isLoading ? (
        <LoadingState compact message="Memuat jenis dokumen resmi..." />
      ) : (
        <div data-gsap-stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(templatesQuery.data ?? []).map((tpl) => {
            const active = selectedType === tpl.type;
            return (
              <button
                key={tpl.type}
                type="button"
                onClick={() => {
                  setSelectedType(tpl.type);
                  setLastGeneratedDoc(null);
                  setGenError(null);
                }}
                className={`flex flex-col items-start rounded-[22px] border p-4 text-left transition-all active:scale-[0.99] ${
                  active
                    ? 'border-[#6EA1FF]/60 bg-[#1B1D24] ring-1 ring-[#6EA1FF]/40'
                    : 'border-white/[0.08] bg-[#151619] hover:border-white/20'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      active
                        ? 'bg-white text-zinc-950'
                        : 'border border-white/10 bg-[#101114] text-zinc-300'
                    }`}
                  >
                    {tpl.code}
                  </span>
                  <FileSpreadsheet
                    className={`h-4 w-4 ${active ? 'text-[#6EA1FF]' : 'text-zinc-500'}`}
                  />
                </div>
                <h2 className="mt-2.5 text-sm font-semibold text-white">{tpl.name}</h2>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">{tpl.description}</p>
              </button>
            );
          })}
        </div>
      )}

      {/* Filter Bar */}
      <section data-gsap-stagger className="minimal-surface p-5">
        <h3 className="text-sm font-semibold text-white">Filter Periode Dokumen</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="doc-filter-mode" className="block text-xs font-medium text-zinc-300">
              Cakupan Data
            </label>
            <select
              id="doc-filter-mode"
              value={filterMode}
              onChange={(e) =>
                setFilterMode(e.target.value as 'month' | 'range' | 'pkl_period')
              }
              className="minimal-input mt-1"
            >
              <option value="month">Per Bulan & Tahun</option>
              <option value="range">Rentang Tanggal Kustom</option>
              <option value="pkl_period">Seluruh Periode PKL</option>
            </select>
          </div>

          {filterMode === 'month' && (
            <>
              <div>
                <label htmlFor="doc-month" className="block text-xs font-medium text-zinc-300">
                  Bulan
                </label>
                <select
                  id="doc-month"
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="minimal-input mt-1"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {getMonthNameId(m)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="doc-year" className="block text-xs font-medium text-zinc-300">
                  Tahun
                </label>
                <select
                  id="doc-year"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="minimal-input mt-1"
                >
                  {[initYear - 1, initYear, initYear + 1].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {filterMode === 'range' && (
            <>
              <div>
                <label htmlFor="doc-start" className="block text-xs font-medium text-zinc-300">
                  Dari Tanggal
                </label>
                <input
                  id="doc-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="minimal-input mt-1"
                />
              </div>
              <div>
                <label htmlFor="doc-end" className="block text-xs font-medium text-zinc-300">
                  Sampai Tanggal
                </label>
                <input
                  id="doc-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="minimal-input mt-1"
                />
              </div>
            </>
          )}

          <div className="flex items-end pb-1.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-300">
              <input
                type="checkbox"
                checked={includeDrafts}
                onChange={(e) => setIncludeDrafts(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-[#101114] text-[#6EA1FF]"
              />
              Sertakan jurnal berstatus Draf (yang belum ditandai Selesai)
            </label>
          </div>
        </div>
      </section>

      {/* Preview & Export Action */}
      {previewQuery.isLoading ? (
        <LoadingState compact message="Menyusun preview dokumen..." />
      ) : previewQuery.isError || !previewQuery.data ? (
        <ErrorState
          message={getApiErrorMessage(previewQuery.error)}
          onRetry={() => void previewQuery.refetch()}
        />
      ) : (
        <div className="space-y-6">
          <ExportDialog
            canGenerate={previewQuery.data.canGenerate}
            isGenerating={generateMutation.isPending}
            isDownloading={Boolean(downloadingId)}
            generatedDoc={lastGeneratedDoc}
            errorMessage={genError}
            onGenerate={(format) => generateMutation.mutate(format)}
            onDownload={(doc) => void handleDownload(doc)}
          />

          <DocumentPreview preview={previewQuery.data} selectedType={selectedType} />
        </div>
      )}

      {/* History */}
      {historyQuery.data && historyQuery.data.items.length > 0 && (
        <section className="minimal-surface p-5">
          <h3 className="text-base font-semibold text-white">Riwayat Dokumen yang Dihasilkan</h3>
          <div className="mt-3 divide-y divide-white/[0.06]">
            {historyQuery.data.items.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-semibold text-zinc-100">{doc.title}</p>
                  <p className="text-xs text-zinc-400">
                    {doc.fileName} • Format {doc.format} •{' '}
                    {doc.fileSize ? `${Math.round(doc.fileSize / 1024)} KB` : ''}
                  </p>
                </div>
                {doc.status === 'COMPLETED' && (
                  <button
                    type="button"
                    disabled={downloadingId === doc.id}
                    onClick={() => void handleDownload(doc)}
                    className="minimal-btn-secondary self-start px-3.5 py-1.5 text-xs sm:self-center"
                  >
                    <Download className="h-3.5 w-3.5 text-[#38D399]" />
                    {downloadingId === doc.id ? 'Mengunduh...' : 'Unduh'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </PageContainer>
  );
}
