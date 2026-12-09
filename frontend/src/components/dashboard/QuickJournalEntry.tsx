import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Eye,
  FolderGit2,
  Layers,
  Loader2,
  Save
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { animateSaveFeedback } from '../../lib/animations';
import { getApiErrorMessage } from '../../lib/apiClient';
import { journalsService } from '../../services/journals.service';
import { projectsService } from '../../services/projects.service';
import type {
  DailyJournalItem,
  JournalStatus,
  WorkTemplateItem
} from '../../types/models';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { JournalStatusBadge } from '../common/JournalStatusBadge';
import { JournalPreview, JournalPreviewFields } from '../journal/JournalPreview';
import { WorkTemplateSelector } from '../templates/WorkTemplateSelector';

interface QuickJournalEntryProps {
  todayLocal: string;
  formattedToday: string;
  scheduleLabel: string;
  isWorkday: boolean;
  existingTodayJournal: DailyJournalItem | null;
}

export function QuickJournalEntry({
  todayLocal,
  formattedToday,
  scheduleLabel,
  isWorkday,
  existingTodayJournal
}: QuickJournalEntryProps) {
  const { user, activeStudentId } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const saveBtnRef = useRef<HTMLButtonElement>(null);

  const [rawNote, setRawNote] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedTemplate, setSelectedTemplate] = useState<WorkTemplateItem | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  const [savedJournal, setSavedJournal] = useState<DailyJournalItem | null>(existingTodayJournal);
  const [showPreview, setShowPreview] = useState(Boolean(existingTodayJournal));
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);

  const [previewFields, setPreviewFields] = useState<JournalPreviewFields>({
    title: '',
    workUnit: '',
    agendaText: '',
    implementation: '',
    workResult: '',
    journalNotes: ''
  });

  useEffect(() => {
    setSavedJournal(existingTodayJournal);
    if (existingTodayJournal) {
      const firstAct = existingTodayJournal.activities[0];
      setRawNote(firstAct?.rawNote || '');
      setSelectedProjectId(firstAct?.projectId || '');
      setShowPreview(true);
      setPreviewFields({
        title: existingTodayJournal.title || firstAct?.title || '',
        workUnit: existingTodayJournal.workUnit || firstAct?.workUnit || '',
        agendaText: Array.isArray(existingTodayJournal.agenda)
          ? existingTodayJournal.agenda.join('\n')
          : '',
        implementation: existingTodayJournal.implementation || '',
        workResult: existingTodayJournal.workResult || firstAct?.workResult || '',
        journalNotes: existingTodayJournal.journalNotes || ''
      });
    }
  }, [existingTodayJournal]);

  const { data: activeProjects = [] } = useQuery({
    queryKey: ['projects', 'ACTIVE', activeStudentId],
    queryFn: () => projectsService.list({ status: 'ACTIVE', studentId: activeStudentId })
  });

  const selectedProject = activeProjects.find((p) => p.id === selectedProjectId);

  const persistJournal = async (
    nextStatus: 'DRAFT' | 'REVIEW_REQUIRED',
    fieldsToSave?: JournalPreviewFields
  ): Promise<DailyJournalItem> => {
    const f = fieldsToSave ?? previewFields;
    const agendaLines = f.agendaText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const existingActId = savedJournal?.activities[0]?.id;
    const titleFallback = f.title.trim() || rawNote.trim().slice(0, 75) || 'Kegiatan PKL Harian';
    const workUnitFallback =
      f.workUnit.trim() || selectedTemplate?.defaultWorkUnit || selectedProject?.workUnit || null;
    const implementationFallback = f.implementation.trim() || rawNote.trim() || null;

    if (savedJournal) {
      return journalsService.update(savedJournal.id, {
        status: nextStatus,
        title: titleFallback,
        workUnit: workUnitFallback,
        agenda: agendaLines,
        implementation: implementationFallback,
        workResult: f.workResult.trim() || null,
        journalNotes: f.journalNotes.trim() || implementationFallback,
        activities: [
          {
            id: existingActId,
            title: titleFallback,
            rawNote,
            workUnit: workUnitFallback,
            structuredNote: implementationFallback,
            agenda: agendaLines,
            implementation: implementationFallback,
            workResult: f.workResult.trim() || null,
            projectId: selectedProjectId || null,
            templateId: selectedTemplate?.id || null
          }
        ]
      });
    }

    return journalsService.create(
      {
        date: todayLocal,
        status: nextStatus,
        title: titleFallback,
        workUnit: workUnitFallback,
        agenda: agendaLines,
        implementation: implementationFallback,
        workResult: f.workResult.trim() || null,
        journalNotes: f.journalNotes.trim() || implementationFallback,
        activities: [
          {
            title: titleFallback,
            rawNote,
            workUnit: workUnitFallback,
            structuredNote: implementationFallback,
            agenda: agendaLines,
            implementation: implementationFallback,
            workResult: f.workResult.trim() || null,
            projectId: selectedProjectId || null,
            templateId: selectedTemplate?.id || null
          }
        ]
      },
      activeStudentId
    );
  };

  const invalidateRelated = () => {
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['journals'] });
    void queryClient.invalidateQueries({ queryKey: ['calendar'] });
  };

  const saveDraftMutation = useMutation({
    mutationFn: async () => persistJournal('DRAFT'),
    onSuccess: (res) => {
      setSavedJournal(res);
      setPreviewFields((prev) => ({
        title: prev.title || res.title || rawNote.trim().slice(0, 75),
        workUnit: prev.workUnit || res.workUnit || '',
        agendaText: prev.agendaText,
        implementation: prev.implementation || res.implementation || rawNote.trim(),
        workResult: prev.workResult || res.workResult || '',
        journalNotes: prev.journalNotes || res.journalNotes || rawNote.trim()
      }));
      setShowPreview(true);
      animateSaveFeedback(saveBtnRef.current);
      invalidateRelated();
      toast.success('Draf jurnal hari ini tersimpan.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      const latest = await persistJournal('DRAFT');
      return journalsService.complete(latest.id);
    },
    onSuccess: (res) => {
      setSavedJournal(res);
      setShowPreview(true);
      invalidateRelated();
      toast.success('Jurnal hari ini ditandai Selesai!');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const busy = saveDraftMutation.isPending || completeMutation.isPending;
  const currentStatus: JournalStatus = savedJournal?.status ?? 'EMPTY';

  return (
    <section
      aria-labelledby="quick-journal-heading"
      className="minimal-surface space-y-4 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="quick-journal-heading"
              className="text-base font-semibold tracking-tight text-zinc-950 sm:text-lg"
            >
              Catatan Cepat Jurnal Hari Ini
            </h2>
            <JournalStatusBadge status={currentStatus} />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1 font-medium text-zinc-800">
              <Calendar className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
              {formattedToday}
            </span>
            <span>•</span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 font-medium ${
                isWorkday
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-zinc-100 text-zinc-600'
              }`}
            >
              {scheduleLabel}
            </span>
          </div>
        </div>

        <Link
          to={`/jurnal?date=${todayLocal}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
        >
          <span>Editor Lengkap</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Quick Template & Active Project Bar */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setTemplateModalOpen(true)}
          className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 text-left text-sm transition hover:border-zinc-300 hover:bg-white"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Layers className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
            <span className="truncate font-medium text-zinc-700">
              {selectedTemplate ? `Template: ${selectedTemplate.name}` : 'Pilih Template Kegiatan'}
            </span>
          </div>
          <span className="text-xs font-medium text-indigo-600">Ubah</span>
        </button>

        <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-1.5">
          <FolderGit2 className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
          <label htmlFor="quick-project" className="sr-only">
            Proyek Terkait
          </label>
          <select
            id="quick-project"
            value={selectedProjectId}
            onChange={(e) => {
              const pid = e.target.value;
              setSelectedProjectId(pid);
              const proj = activeProjects.find((p) => p.id === pid);
              if (proj?.workUnit && !previewFields.workUnit) {
                setPreviewFields((prev) => ({ ...prev, workUnit: proj.workUnit || '' }));
              }
            }}
            className="w-full bg-transparent py-1 text-sm text-zinc-700 focus:outline-none"
          >
            <option value="">-- Hubungkan ke proyek aktif (opsional) --</option>
            {activeProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {selectedTemplate?.promptHint && (
        <p className="rounded-xl border border-indigo-100 bg-indigo-50/50 px-3.5 py-2 text-xs text-indigo-900">
          <strong>Panduan template:</strong> {selectedTemplate.promptHint}
        </p>
      )}

      {selectedProject?.latestActivity && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 px-3.5 py-2.5 text-xs text-zinc-600">
          <span className="font-semibold text-zinc-800">
            Konteks aktivitas terakhir pada proyek "{selectedProject.name}" (
            {selectedProject.latestActivity.formattedDate}):
          </span>{' '}
          {selectedProject.latestActivity.title} — <em>Tuliskan aktivitas baru yang kamu kerjakan hari ini.</em>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="quick-title" className="block text-xs font-semibold text-zinc-700">
            Judul Kegiatan (untuk Tabel Form-4)
          </label>
          <input
            id="quick-title"
            type="text"
            value={previewFields.title}
            onChange={(e) => setPreviewFields((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="Contoh: Membuat komponen navbar React"
            className="minimal-input mt-1"
          />
        </div>
        <div>
          <label htmlFor="quick-work-unit" className="block text-xs font-semibold text-zinc-700">
            Unit Kerja / Pekerjaan
          </label>
          <input
            id="quick-work-unit"
            type="text"
            value={previewFields.workUnit}
            onChange={(e) => setPreviewFields((prev) => ({ ...prev, workUnit: e.target.value }))}
            placeholder="Contoh: Pengembangan Antarmuka"
            className="minimal-input mt-1"
          />
        </div>
      </div>

      <div>
        <label htmlFor="quick-raw-note" className="block text-xs font-semibold text-zinc-700">
          Catatan Pekerjaan Hari Ini
        </label>
        <textarea
          id="quick-raw-note"
          rows={4}
          value={rawNote}
          onChange={(e) => setRawNote(e.target.value)}
          placeholder="Ceritakan pekerjaan yang kamu lakukan hari ini..."
          className="minimal-input mt-1 leading-relaxed"
        />
        <p className="mt-1.5 text-xs text-zinc-400">
          Contoh: &ldquo;Hari ini membuat komponen navbar menggunakan React, memperbaiki responsive layout, dan melakukan testing di browser.&rdquo;
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            ref={saveBtnRef}
            type="button"
            disabled={busy || rawNote.trim().length < 2}
            onClick={() => saveDraftMutation.mutate()}
            className="minimal-btn-secondary"
          >
            {saveDraftMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Simpan Draf</span>
          </button>

          {currentStatus !== 'COMPLETED' && currentStatus !== 'APPROVED' && (
            <button
              type="button"
              disabled={busy || rawNote.trim().length < 2}
              onClick={() => setConfirmCompleteOpen(true)}
              className="minimal-btn-primary"
            >
              {completeMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              )}
              <span>Simpan & Selesaikan Jurnal</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (!showPreview) {
              setPreviewFields((prev) => ({
                ...prev,
                title: prev.title || rawNote.trim().slice(0, 75),
                implementation: prev.implementation || rawNote.trim()
              }));
            }
            setShowPreview((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-950"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showPreview ? 'Tutup Preview Form-4' : 'Preview & Detail Form-4'}</span>
        </button>
      </div>

      {showPreview && (
        <div className="pt-2">
          <JournalPreview
            status={currentStatus}
            rawNoteReference={rawNote}
            fields={previewFields}
            onChangeField={(k, v) => setPreviewFields((prev) => ({ ...prev, [k]: v }))}
            isSaving={saveDraftMutation.isPending}
            isCompleting={completeMutation.isPending}
            onSaveDraft={() => saveDraftMutation.mutate()}
            onComplete={() => completeMutation.mutate()}
            userRole={user?.role ?? 'STUDENT'}
          />
        </div>
      )}

      <WorkTemplateSelector
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        onSelect={(tpl) => {
          setSelectedTemplate(tpl);
          if (tpl.defaultWorkUnit && !previewFields.workUnit) {
            setPreviewFields((prev) => ({ ...prev, workUnit: tpl.defaultWorkUnit || '' }));
          }
          toast.info(`Template "${tpl.name}" diterapkan. Ceritakan pekerjaan aktualmu hari ini.`);
        }}
      />

      <ConfirmDialog
        open={confirmCompleteOpen}
        variant="primary"
        title="Selesaikan Jurnal Hari Ini?"
        description="Pastikan judul, unit kerja, dan catatan pekerjaan sudah sesuai aktivitasmu hari ini sebelum menandainya sebagai Selesai."
        confirmLabel="Ya, Tandai Selesai"
        isLoading={completeMutation.isPending}
        onCancel={() => setConfirmCompleteOpen(false)}
        onConfirm={() => {
          completeMutation.mutate();
          setConfirmCompleteOpen(false);
        }}
      />
    </section>
  );
}
