import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getApiErrorMessage, resolveBackendAssetUrl } from '../../lib/apiClient';
import { formatTime24 } from '../../lib/dateFormat';
import { aiService } from '../../services/ai.service';
import { attachmentsService } from '../../services/attachments.service';
import { JournalActivityInput, journalsService } from '../../services/journals.service';
import { projectsService } from '../../services/projects.service';
import type {
  AiJournalDraftResponse,
  AttachmentItem,
  DailyJournalItem,
  JournalByDateResponse,
  JournalStatus,
  WorkTemplateItem
} from '../../types/models';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { JournalStatusBadge } from '../common/JournalStatusBadge';
import { WorkTemplateSelector } from '../templates/WorkTemplateSelector';
import { JournalPreview, JournalPreviewFields } from './JournalPreview';

export interface ActivityDraftState {
  localKey: string;
  id?: string;
  title: string;
  rawNote: string;
  workUnit: string;
  projectId: string;
  templateId: string;
  workResult: string;
  additionalNotes: string;
  attachments: AttachmentItem[];
  showOptional: boolean;
}

function createEmptyActivity(): ActivityDraftState {
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: '',
    rawNote: '',
    workUnit: '',
    projectId: '',
    templateId: '',
    workResult: '',
    additionalNotes: '',
    attachments: [],
    showOptional: false
  };
}

type AutoSaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

interface JournalEditorProps {
  date: string;
  dayData: JournalByDateResponse;
  onJournalUpdated: (journal: DailyJournalItem) => void;
}

export function JournalEditor({ date, dayData, onJournalUpdated }: JournalEditorProps) {
  const { user, activeStudentId } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const existingJournal = dayData.journal;
  const canEdit = user?.role === 'STUDENT' || user?.role === 'ADMIN';

  const [journalId, setJournalId] = useState<string | null>(existingJournal?.id ?? null);
  const [status, setStatus] = useState<JournalStatus>(existingJournal?.status ?? 'EMPTY');
  const [activities, setActivities] = useState<ActivityDraftState[]>([createEmptyActivity()]);

  const [previewFields, setPreviewFields] = useState<JournalPreviewFields>({
    title: '',
    workUnit: '',
    agendaText: '',
    implementation: '',
    workResult: '',
    journalNotes: ''
  });
  const [showAiPanel, setShowAiPanel] = useState(Boolean(existingJournal));
  const [aiMeta, setAiMeta] = useState<Pick<
    AiJournalDraftResponse,
    'clarification_questions' | 'missing_information' | 'disclaimer'
  > | null>(null);

  const [autoSaveState, setAutoSaveState] = useState<AutoSaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);

  const [templateTargetIdx, setTemplateTargetIdx] = useState<number | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);

  const hydratedDateRef = useRef<string>('');
  const retryCountRef = useRef<number>(0);

  // Sync state when date or backend existing journal loads
  useEffect(() => {
    const j = dayData.journal;
    const nextKey = `${date}:${j?.id ?? 'new'}`;
    if (hydratedDateRef.current === nextKey) {
      return;
    }
    setJournalId(j?.id ?? null);
    setStatus(j?.status ?? 'EMPTY');
    setAutoSaveState(j ? 'saved' : 'idle');
    setSaveErrorMsg(null);
    retryCountRef.current = 0;

    if (j && j.activities.length > 0) {
      setActivities(
        j.activities.map((a) => ({
          localKey: a.id,
          id: a.id,
          title: a.title || '',
          rawNote: a.rawNote || '',
          workUnit: a.workUnit || '',
          projectId: a.projectId || '',
          templateId: a.templateId || '',
          workResult: a.workResult || '',
          additionalNotes: a.additionalNotes || '',
          attachments: a.attachments ?? [],
          showOptional: Boolean(a.workResult || a.additionalNotes || (a.attachments?.length ?? 0) > 0)
        }))
      );
      setPreviewFields({
        title: j.title || j.activities[0]?.title || '',
        workUnit: j.workUnit || j.activities[0]?.workUnit || '',
        agendaText: Array.isArray(j.agenda) ? j.agenda.join('\n') : '',
        implementation: j.implementation || '',
        workResult: j.workResult || j.activities[0]?.workResult || '',
        journalNotes: j.journalNotes || ''
      });
      setShowAiPanel(true);
    } else {
      setActivities([createEmptyActivity()]);
      setPreviewFields({
        title: '',
        workUnit: '',
        agendaText: '',
        implementation: '',
        workResult: '',
        journalNotes: ''
      });
      setShowAiPanel(false);
    }
    setAiMeta(null);
    hydratedDateRef.current = `${date}:${j?.id ?? 'new'}`;
  }, [date, dayData.journal]);

  const { data: activeProjects = [] } = useQuery({
    queryKey: ['projects', 'ACTIVE', activeStudentId],
    queryFn: () => projectsService.list({ status: 'ACTIVE', studentId: activeStudentId })
  });

  // Warn user before leaving page while auto-save is dirty or in flight
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (autoSaveState === 'dirty' || autoSaveState === 'saving') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [autoSaveState]);

  const buildJournalPayload = useCallback(
    (overrideStatus?: 'DRAFT' | 'AI_GENERATED' | 'REVIEW_REQUIRED', overrideFields?: JournalPreviewFields) => {
      const f = overrideFields ?? previewFields;
      const validActs: JournalActivityInput[] = activities
        .filter((a) => a.rawNote.trim().length > 0)
        .map((a) => ({
          id: a.id,
          title: a.title.trim() || f.title.trim() || a.rawNote.trim().slice(0, 75),
          rawNote: a.rawNote,
          workUnit: a.workUnit.trim() || f.workUnit.trim() || null,
          structuredNote: f.implementation.trim() || null,
          implementation: f.implementation.trim() || null,
          workResult: a.workResult.trim() || f.workResult.trim() || null,
          additionalNotes: a.additionalNotes.trim() || null,
          projectId: a.projectId || null,
          templateId: a.templateId || null,
          attachmentIds: a.attachments.map((att) => att.id)
        }));

      const agendaLines = f.agendaText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      return {
        status: overrideStatus,
        title: f.title.trim() || validActs[0]?.title || null,
        workUnit: f.workUnit.trim() || validActs[0]?.workUnit || null,
        agenda: agendaLines,
        implementation: f.implementation.trim() || null,
        workResult: f.workResult.trim() || validActs[0]?.workResult || null,
        journalNotes: f.journalNotes.trim() || null,
        activities: validActs
      };
    },
    [activities, previewFields]
  );

  const performSave = useCallback(
    async (
      targetStatus?: 'DRAFT' | 'AI_GENERATED' | 'REVIEW_REQUIRED',
      overrideFields?: JournalPreviewFields
    ): Promise<DailyJournalItem | null> => {
      const payload = buildJournalPayload(targetStatus, overrideFields);
      if (payload.activities.length === 0) {
        return null;
      }

      setAutoSaveState('saving');
      setSaveErrorMsg(null);

      try {
        let saved: DailyJournalItem;
        if (journalId) {
          saved = await journalsService.update(journalId, payload);
        } else {
          saved = await journalsService.create(
            {
              ...payload,
              date,
              status: targetStatus ?? 'DRAFT'
            },
            activeStudentId
          );
        }

        retryCountRef.current = 0;
        setJournalId(saved.id);
        setStatus(saved.status);
        setActivities((prev) =>
          prev.map((a, idx) => ({
            ...a,
            id: saved.activities[idx]?.id ?? a.id
          }))
        );
        setAutoSaveState('saved');
        setLastSavedAt(formatTime24(new Date()));
        hydratedDateRef.current = `${date}:${saved.id}`;
        onJournalUpdated(saved);
        void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        void queryClient.invalidateQueries({ queryKey: ['calendar'] });
        void queryClient.invalidateQueries({ queryKey: ['journals', 'list'] });
        return saved;
      } catch (err) {
        const msg = getApiErrorMessage(
          err,
          'Jurnal belum berhasil disimpan. Periksa koneksi internet dan coba lagi.'
        );
        setAutoSaveState('error');
        setSaveErrorMsg(msg);
        throw err;
      }
    },
    [activeStudentId, buildJournalPayload, date, journalId, onJournalUpdated, queryClient]
  );

  // Debounced auto-save whenever user edits any input (1.5s after typing stops)
  useEffect(() => {
    if (!canEdit || autoSaveState !== 'dirty') return;
    const hasNonEmptyRawNote = activities.some((a) => a.rawNote.trim().length >= 3);
    if (!hasNonEmptyRawNote) return;

    const timer = window.setTimeout(() => {
      void performSave(
        status === 'AI_GENERATED' || status === 'REVIEW_REQUIRED' ? status : 'DRAFT'
      ).catch(() => {
        // Limited automatic retry (1 retry after 3s) if first auto-save attempt failed
        if (retryCountRef.current < 1) {
          retryCountRef.current += 1;
          window.setTimeout(() => {
            void performSave('DRAFT').catch(() => undefined);
          }, 3000);
        }
      });
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [activities, autoSaveState, canEdit, performSave, status]);

  const updateActivityField = <K extends keyof ActivityDraftState>(
    idx: number,
    key: K,
    value: ActivityDraftState[K]
  ) => {
    setActivities((prev) => prev.map((a, i) => (i === idx ? { ...a, [key]: value } : a)));
    setAutoSaveState('dirty');
  };

  const updatePreviewField = (key: keyof JournalPreviewFields, value: string) => {
    setPreviewFields((prev) => ({ ...prev, [key]: value }));
    setAutoSaveState('dirty');
  };

  const handlePhotoUpload = async (idx: number, file: File | undefined) => {
    if (!file) return;
    setUploadingIdx(idx);
    try {
      const uploaded = await attachmentsService.upload(file, {
        activityId: activities[idx]?.id,
        studentId: activeStudentId
      });
      setActivities((prev) =>
        prev.map((a, i) =>
          i === idx ? { ...a, attachments: [...a.attachments, uploaded] } : a
        )
      );
      setAutoSaveState('dirty');
      toast.success(`Foto "${uploaded.sanitizedName}" berhasil diunggah.`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunggah foto lampiran.'));
    } finally {
      setUploadingIdx(null);
    }
  };

  const handleRemoveAttachment = async (actIdx: number, attId: string) => {
    try {
      await attachmentsService.remove(attId);
      setActivities((prev) =>
        prev.map((a, i) =>
          i === actIdx
            ? { ...a, attachments: a.attachments.filter((att) => att.id !== attId) }
            : a
        )
      );
      toast.info('Lampiran foto dihapus.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const generateAiMutation = useMutation({
    mutationFn: async (clarificationAnswers?: Array<{ question: string; answer: string }>) => {
      const combinedNote = activities
        .map((a) => a.rawNote.trim())
        .filter(Boolean)
        .join('\n');
      const primary = activities[0];
      const projectObj = activeProjects.find((p) => p.id === primary?.projectId);

      const aiDraft = await aiService.generateJournal({
        rawNote: combinedNote,
        workUnit: previewFields.workUnit || primary?.workUnit || projectObj?.workUnit || undefined,
        projectName: projectObj?.name,
        knownWorkResult: primary?.workResult || previewFields.workResult || undefined,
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

      const saved = await performSave(targetStatus, nextFields);
      return { aiDraft, nextFields, saved };
    },
    onSuccess: ({ aiDraft, nextFields }) => {
      setPreviewFields(nextFields);
      setShowAiPanel(true);
      setAiMeta({
        clarification_questions: aiDraft.clarification_questions,
        missing_information: aiDraft.missing_information,
        disclaimer: aiDraft.disclaimer
      });
      toast.success('Jurnal AI berhasil disusun sebagai draf. Periksa sebelum menyelesaikan.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      const saved = await performSave(
        status === 'AI_GENERATED' || status === 'REVIEW_REQUIRED' ? status : 'DRAFT'
      );
      if (!saved) throw new Error('Catat minimal satu kegiatan terlebih dahulu.');
      return journalsService.complete(saved.id);
    },
    onSuccess: (res) => {
      setStatus(res.status);
      hydratedDateRef.current = `${date}:${res.id}`;
      onJournalUpdated(res);
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['calendar'] });
      void queryClient.invalidateQueries({ queryKey: ['journals', 'list'] });
      toast.success('Jurnal harian ditandai Selesai!');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const approveMutation = useMutation({
    mutationFn: async (instructorNote: string) => {
      if (!journalId) throw new Error('Jurnal belum disimpan');
      return journalsService.approve(journalId, instructorNote || null);
    },
    onSuccess: (res) => {
      setStatus(res.status);
      hydratedDateRef.current = `${date}:${res.id}`;
      onJournalUpdated(res);
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['journals', 'list'] });
      toast.success('Jurnal disetujui.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const reviseMutation = useMutation({
    mutationFn: async (reason: string) => {
      if (!journalId) throw new Error('Jurnal belum disimpan');
      return journalsService.revise(journalId, reason);
    },
    onSuccess: (res) => {
      setStatus(res.status);
      hydratedDateRef.current = `${date}:${res.id}`;
      onJournalUpdated(res);
      void queryClient.invalidateQueries({ queryKey: ['journals', 'list'] });
      toast.info('Jurnal dibuka kembali untuk revisi.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const handleResetConfirm = () => {
    setActivities([createEmptyActivity()]);
    setPreviewFields({
      title: '',
      workUnit: '',
      agendaText: '',
      implementation: '',
      workResult: '',
      journalNotes: ''
    });
    setAiMeta(null);
    setAutoSaveState('idle');
    setSaveErrorMsg(null);
    setConfirmResetOpen(false);
    toast.info('Input formulir direset.');
  };

  const hasEnoughNoteForAi = activities.some((a) => a.rawNote.trim().length >= 3);
  const combinedRawReference = activities
    .map((a, i) => (activities.length > 1 ? `Aktivitas ${i + 1}: ${a.rawNote}` : a.rawNote))
    .filter(Boolean)
    .join('\n');

  return (
    <div className="space-y-6">
      {/* Status & Auto-Save Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <JournalStatusBadge status={status} />
          {journalId && (
            <span className="text-xs text-slate-500">
              Data tersimpan untuk tanggal ini dimuat — perubahan akan memperbarui jurnal yang sama.
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs" aria-live="polite">
          {autoSaveState === 'saving' && (
            <span className="inline-flex items-center gap-1.5 font-medium text-indigo-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Menyimpan...
            </span>
          )}
          {autoSaveState === 'saved' && (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Tersimpan{lastSavedAt ? ` • ${lastSavedAt}` : ''}
            </span>
          )}
          {autoSaveState === 'dirty' && (
            <span className="font-medium text-amber-700">Perubahan belum disimpan...</span>
          )}
          {autoSaveState === 'error' && (
            <div className="flex items-center gap-2 text-rose-700">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{saveErrorMsg || 'Jurnal belum berhasil disimpan.'}</span>
              <button
                type="button"
                onClick={() => void performSave('DRAFT').catch(() => undefined)}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700"
              >
                <RefreshCw className="h-3 w-3" />
                Coba Lagi
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Activity Input Cards */}
      <div className="space-y-4">
        {activities.map((act, idx) => {
          const matchedProject = activeProjects.find((p) => p.id === act.projectId);
          return (
            <div
              key={act.localKey}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Aktivitas {activities.length > 1 ? `#${idx + 1}` : 'Hari Ini'}
                </h2>
                <div className="flex items-center gap-2">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setTemplateTargetIdx(idx)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      Pilih Template
                    </button>
                  )}
                  {canEdit && activities.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setActivities((prev) => prev.filter((_, i) => i !== idx));
                        setAutoSaveState('dirty');
                      }}
                      aria-label={`Hapus aktivitas #${idx + 1}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor={`raw-note-${idx}`}
                    className="block text-sm font-medium text-slate-700"
                  >
                    Catatan Singkat Kegiatan <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    id={`raw-note-${idx}`}
                    rows={4}
                    disabled={!canEdit}
                    value={act.rawNote}
                    onChange={(e) => updateActivityField(idx, 'rawNote', e.target.value)}
                    placeholder="Ceritakan pekerjaan yang kamu lakukan hari ini..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 disabled:bg-slate-50"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`project-${idx}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Proyek atau Pekerjaan Terkait (Opsional)
                    </label>
                    <select
                      id={`project-${idx}`}
                      disabled={!canEdit}
                      value={act.projectId}
                      onChange={(e) => {
                        const pid = e.target.value;
                        const proj = activeProjects.find((p) => p.id === pid);
                        updateActivityField(idx, 'projectId', pid);
                        if (proj?.workUnit && !act.workUnit) {
                          updateActivityField(idx, 'workUnit', proj.workUnit);
                        }
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
                    >
                      <option value="">-- Tidak terhubung ke proyek --</option>
                      {activeProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`work-unit-${idx}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Unit Kerja / Bagian
                    </label>
                    <input
                      id={`work-unit-${idx}`}
                      type="text"
                      disabled={!canEdit}
                      value={act.workUnit}
                      onChange={(e) => updateActivityField(idx, 'workUnit', e.target.value)}
                      placeholder="Contoh: Pengembangan Antarmuka"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                    />
                  </div>
                </div>

                {matchedProject?.latestActivity && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">
                      Konteks proyek sebelumnya ({matchedProject.latestActivity.formattedDate}):
                    </span>{' '}
                    {matchedProject.latestActivity.title}.{' '}
                    <span className="italic">
                      Pastikan Anda tetap menuliskan progres yang dikerjakan hari ini.
                    </span>
                  </div>
                )}

                {/* Progressive Disclosure for optional fields & photo upload */}
                <div>
                  <button
                    type="button"
                    onClick={() => updateActivityField(idx, 'showOptional', !act.showOptional)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    {act.showOptional ? (
                      <>
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        Sembunyikan hasil pekerjaan, foto & catatan tambahan
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        Tampilkan hasil pekerjaan, lampiran foto & catatan tambahan
                      </>
                    )}
                  </button>

                  {act.showOptional && (
                    <div className="mt-3 space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`work-result-${idx}`}
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Hasil Pekerjaan (jika diketahui)
                          </label>
                          <input
                            id={`work-result-${idx}`}
                            type="text"
                            disabled={!canEdit}
                            value={act.workResult}
                            onChange={(e) => updateActivityField(idx, 'workResult', e.target.value)}
                            placeholder="Contoh: Navbar responsif berfungsi di mobile & desktop"
                            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`extra-notes-${idx}`}
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Catatan Tambahan
                          </label>
                          <input
                            id={`extra-notes-${idx}`}
                            type="text"
                            disabled={!canEdit}
                            value={act.additionalNotes}
                            onChange={(e) =>
                              updateActivityField(idx, 'additionalNotes', e.target.value)
                            }
                            placeholder="Catatan kendala atau tindak lanjut..."
                            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                          />
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-700">
                          Lampiran Foto Kegiatan (JPG, PNG, WEBP maks. 5 MB)
                        </p>
                        {canEdit && (
                          <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">
                            {uploadingIdx === idx ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <ImagePlus className="h-4 w-4" />
                            )}
                            <span>
                              {uploadingIdx === idx ? 'Mengunggah...' : 'Unggah Foto Kegiatan'}
                            </span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="sr-only"
                              disabled={uploadingIdx === idx}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                void handlePhotoUpload(idx, file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        )}

                        {act.attachments.length > 0 && (
                          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {act.attachments.map((att) => (
                              <div
                                key={att.id}
                                className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white"
                              >
                                <img
                                  src={resolveBackendAssetUrl(att.url)}
                                  alt={att.sanitizedName}
                                  className="h-24 w-full object-cover"
                                />
                                <div className="flex items-center justify-between gap-1 px-2 py-1 text-[11px] text-slate-600">
                                  <span className="truncate">{att.sanitizedName}</span>
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => void handleRemoveAttachment(idx, att.id)}
                                      aria-label={`Hapus foto ${att.sanitizedName}`}
                                      className="rounded p-0.5 text-rose-500 hover:bg-rose-50"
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
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {canEdit && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActivities((prev) => [...prev, createEmptyActivity()])}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tambahkan Aktivitas Lain
              </button>

              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Input
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={!hasEnoughNoteForAi || autoSaveState === 'saving'}
                onClick={() => void performSave('DRAFT').catch(() => undefined)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Simpan Draf</span>
              </button>

              <button
                type="button"
                disabled={!hasEnoughNoteForAi || generateAiMutation.isPending}
                onClick={() => generateAiMutation.mutate(undefined)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                {generateAiMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Generate dengan AI</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* AI-Generated Journal Editor & Preview */}
      {(showAiPanel || generateAiMutation.isPending || existingJournal) && (
        <JournalPreview
          status={status === 'EMPTY' ? 'DRAFT' : status}
          rawNoteReference={combinedRawReference}
          fields={previewFields}
          onChangeField={updatePreviewField}
          clarificationQuestions={aiMeta?.clarification_questions}
          missingInformation={aiMeta?.missing_information}
          disclaimer={aiMeta?.disclaimer}
          onRegenerateWithClarifications={(answers) => generateAiMutation.mutate(answers)}
          isGenerating={generateAiMutation.isPending}
          isSaving={autoSaveState === 'saving'}
          isCompleting={completeMutation.isPending}
          isApproving={approveMutation.isPending}
          isRevising={reviseMutation.isPending}
          onSaveDraft={() => void performSave('DRAFT').catch(() => undefined)}
          onComplete={() => completeMutation.mutate()}
          onRevise={(reason) => reviseMutation.mutate(reason)}
          onApprove={(note) => approveMutation.mutate(note)}
          userRole={user?.role ?? 'STUDENT'}
          existingInstructorNote={existingJournal?.instructorNote}
        />
      )}

      <WorkTemplateSelector
        open={templateTargetIdx !== null}
        onClose={() => setTemplateTargetIdx(null)}
        onSelect={(tpl: WorkTemplateItem) => {
          if (templateTargetIdx === null) return;
          updateActivityField(templateTargetIdx, 'templateId', tpl.id);
          if (tpl.defaultWorkUnit) {
            updateActivityField(templateTargetIdx, 'workUnit', tpl.defaultWorkUnit);
          }
          toast.info(`Template "${tpl.name}" dipilih.`);
        }}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Input Jurnal?"
        description="Isian formulir di halaman ini akan dikosongkan. Perubahan belum tersimpan akan hilang."
        confirmLabel="Ya, Reset"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={handleResetConfirm}
      />
    </div>
  );
}
