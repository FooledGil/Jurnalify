import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  FolderGit2,
  Layers,
  Loader2,
  Save,
  Sparkles
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { animateSaveFeedback } from '../../lib/animations';
import { getApiErrorMessage } from '../../lib/apiClient';
import { aiService } from '../../services/ai.service';
import { journalsService } from '../../services/journals.service';
import { projectsService } from '../../services/projects.service';
import type {
  AiJournalDraftResponse,
  DailyJournalItem,
  JournalStatus,
  WorkTemplateItem
} from '../../types/models';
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
  const [aiMeta, setAiMeta] = useState<Pick<
    AiJournalDraftResponse,
    'clarification_questions' | 'missing_information' | 'disclaimer'
  > | null>(null);
  const [showPreview, setShowPreview] = useState(Boolean(existingTodayJournal));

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
    nextStatus: 'DRAFT' | 'AI_GENERATED' | 'REVIEW_REQUIRED',
    fieldsToSave?: JournalPreviewFields
  ): Promise<DailyJournalItem> => {
    const f = fieldsToSave ?? previewFields;
    const agendaLines = f.agendaText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const existingActId = savedJournal?.activities[0]?.id;
    const titleFallback = f.title.trim() || rawNote.trim().slice(0, 75) || 'Kegiatan PKL Harian';

    if (savedJournal) {
      return journalsService.update(savedJournal.id, {
        status: nextStatus,
        title: titleFallback,
        workUnit: f.workUnit || selectedTemplate?.defaultWorkUnit || selectedProject?.workUnit || null,
        agenda: agendaLines,
        implementation: f.implementation || null,
        workResult: f.workResult || null,
        journalNotes: f.journalNotes || null,
        activities: [
          {
            id: existingActId,
            title: titleFallback,
            rawNote,
            workUnit: f.workUnit || selectedTemplate?.defaultWorkUnit || null,
            structuredNote: f.implementation || null,
            agenda: agendaLines,
            implementation: f.implementation || null,
            workResult: f.workResult || null,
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
        workUnit: f.workUnit || selectedTemplate?.defaultWorkUnit || selectedProject?.workUnit || null,
        agenda: agendaLines,
        implementation: f.implementation || null,
        workResult: f.workResult || null,
        journalNotes: f.journalNotes || null,
        activities: [
          {
            title: titleFallback,
            rawNote,
            workUnit: f.workUnit || selectedTemplate?.defaultWorkUnit || null,
            structuredNote: f.implementation || null,
            agenda: agendaLines,
            implementation: f.implementation || null,
            workResult: f.workResult || null,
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
      animateSaveFeedback(saveBtnRef.current);
      invalidateRelated();
      toast.success('Draf jurnal hari ini tersimpan.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const generateAiMutation = useMutation({
    mutationFn: async (clarificationAnswers?: Array<{ question: string; answer: string }>) => {
      const aiDraft = await aiService.generateJournal({
        rawNote,
        workUnit: previewFields.workUnit || selectedTemplate?.defaultWorkUnit || selectedProject?.workUnit,
        projectName: selectedProject?.name,
        templateName: selectedTemplate?.name,
        knownWorkResult: previewFields.workResult || undefined,
        clarificationAnswers
      });

      const nextFields: JournalPreviewFields = {
        title: aiDraft.activity_title,
        workUnit: aiDraft.work_unit,
        agendaText: aiDraft.agenda.join('\n'),
        implementation: aiDraft.implementation,
        workResult: aiDraft.work_result,
        journalNotes: aiDraft.journal_notes
      };

      const targetStatus: 'AI_GENERATED' | 'REVIEW_REQUIRED' =
        aiDraft.status_recommendation === 'REVIEW_REQUIRED' ? 'REVIEW_REQUIRED' : 'AI_GENERATED';

      const persisted = await persistJournal(targetStatus, nextFields);
      return { aiDraft, nextFields, persisted };
    },
    onSuccess: ({ aiDraft, nextFields, persisted }) => {
      setPreviewFields(nextFields);
      setSavedJournal(persisted);
      setShowPreview(true);
      setAiMeta({
        clarification_questions: aiDraft.clarification_questions,
        missing_information: aiDraft.missing_information,
        disclaimer: aiDraft.disclaimer
      });
      invalidateRelated();
      toast.success('Draf AI berhasil disusun. Periksa kembali sebelum menyelesaikan jurnal.');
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
      invalidateRelated();
      toast.success('Jurnal hari ini ditandai Selesai!');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const busy =
    saveDraftMutation.isPending || generateAiMutation.isPending || completeMutation.isPending;
  const currentStatus: JournalStatus = savedJournal?.status ?? 'EMPTY';

  return (
    <section
      aria-labelledby="quick-journal-heading"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="quick-journal-heading" className="text-lg font-bold text-slate-900">
              Catatan Cepat Jurnal Hari Ini
            </h2>
            <JournalStatusBadge status={currentStatus} />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 font-medium text-slate-800">
              <Calendar className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
              {formattedToday}
            </span>
            <span>•</span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 font-medium ${
                isWorkday
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {scheduleLabel}
            </span>
          </div>
        </div>

        <Link
          to={`/jurnal?date=${todayLocal}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-sm transition hover:border-indigo-300 hover:bg-indigo-50/40"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Layers className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
            <span className="truncate font-medium text-slate-700">
              {selectedTemplate ? `Template: ${selectedTemplate.name}` : 'Pilih Template Kegiatan'}
            </span>
          </div>
          <span className="text-xs font-semibold text-indigo-600">Ubah</span>
        </button>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
          <FolderGit2 className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <label htmlFor="quick-project" className="sr-only">
            Proyek Terkait
          </label>
          <select
            id="quick-project"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="w-full bg-transparent py-1 text-sm text-slate-700 focus:outline-none"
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
        <p className="rounded-xl bg-indigo-50/60 px-3.5 py-2 text-xs text-indigo-900">
          <strong>Panduan template:</strong> {selectedTemplate.promptHint}
        </p>
      )}

      {selectedProject?.latestActivity && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">
            Konteks aktivitas terakhir pada proyek "{selectedProject.name}" ({selectedProject.latestActivity.formattedDate}):
          </span>{' '}
          {selectedProject.latestActivity.title} — <em>Tuliskan aktivitas baru yang kamu kerjakan hari ini.</em>
        </div>
      )}

      <div>
        <label htmlFor="quick-raw-note" className="sr-only">
          Catatan pekerjaan hari ini
        </label>
        <textarea
          id="quick-raw-note"
          rows={4}
          value={rawNote}
          onChange={(e) => setRawNote(e.target.value)}
          placeholder="Ceritakan pekerjaan yang kamu lakukan hari ini..."
          className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500"
        />
        <p className="mt-1.5 text-xs text-slate-500">
          Contoh: &ldquo;Hari ini membuat komponen navbar menggunakan React, memperbaiki responsive layout, dan melakukan testing di browser.&rdquo;
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          ref={saveBtnRef}
          type="button"
          disabled={busy || rawNote.trim().length < 2}
          onClick={() => saveDraftMutation.mutate()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saveDraftMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Simpan Draf</span>
        </button>

        <button
          type="button"
          disabled={busy || rawNote.trim().length < 3}
          onClick={() => generateAiMutation.mutate(undefined)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {generateAiMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Generate Jurnal</span>
        </button>
      </div>

      {(showPreview || generateAiMutation.isPending) && (
        <div className="pt-2">
          <JournalPreview
            status={currentStatus}
            rawNoteReference={rawNote}
            fields={previewFields}
            onChangeField={(k, v) => setPreviewFields((prev) => ({ ...prev, [k]: v }))}
            clarificationQuestions={aiMeta?.clarification_questions}
            missingInformation={aiMeta?.missing_information}
            disclaimer={aiMeta?.disclaimer}
            onRegenerateWithClarifications={(answers) => generateAiMutation.mutate(answers)}
            isGenerating={generateAiMutation.isPending}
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
    </section>
  );
}
