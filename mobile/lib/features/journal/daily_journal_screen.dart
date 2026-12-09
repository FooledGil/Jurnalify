import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../core/utils/date_format_id.dart';
import '../../models/models.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';
import '../../widgets/work_template_sheet.dart';

class _ActivityDraft {
  _ActivityDraft({
    required this.localKey,
    this.id,
    String title = '',
    String rawNote = '',
    String workUnit = '',
    this.projectId = '',
    this.templateId = '',
    String workResult = '',
    String additionalNotes = '',
    List<AttachmentItem>? attachments,
    this.showOptional = false,
  })  : titleCtrl = TextEditingController(text: title),
        rawNoteCtrl = TextEditingController(text: rawNote),
        workUnitCtrl = TextEditingController(text: workUnit),
        workResultCtrl = TextEditingController(text: workResult),
        additionalNotesCtrl = TextEditingController(text: additionalNotes),
        attachments = List<AttachmentItem>.from(attachments ?? const []);

  final String localKey;
  String? id;
  final TextEditingController titleCtrl;
  final TextEditingController rawNoteCtrl;
  final TextEditingController workUnitCtrl;
  final TextEditingController workResultCtrl;
  final TextEditingController additionalNotesCtrl;
  String projectId;
  String templateId;
  List<AttachmentItem> attachments;
  bool showOptional;

  void dispose() {
    titleCtrl.dispose();
    rawNoteCtrl.dispose();
    workUnitCtrl.dispose();
    workResultCtrl.dispose();
    additionalNotesCtrl.dispose();
  }
}

class DailyJournalScreen extends ConsumerStatefulWidget {
  const DailyJournalScreen({
    super.key,
    this.initialDate,
    this.initialTab,
  });

  final String? initialDate;
  final String? initialTab;

  @override
  ConsumerState<DailyJournalScreen> createState() => _DailyJournalScreenState();
}

class _DailyJournalScreenState extends ConsumerState<DailyJournalScreen> {
  late String _activeDate =
      widget.initialDate?.isNotEmpty == true ? widget.initialDate! : getLocalIsoDate();
  late String _activeTab =
      widget.initialTab == 'riwayat' ? 'riwayat' : 'editor';

  bool _loadingDay = true;
  String? _dayError;
  JournalByDateResponse? _dayData;

  bool _loadingHistory = false;
  String? _historyError;
  List<DailyJournalItem> _historyItems = const [];
  final _searchCtrl = TextEditingController();
  String _statusFilter = '';

  List<ProjectItem> _activeProjects = const [];

  // Editor state
  String? _journalId;
  String _status = 'EMPTY';
  final List<_ActivityDraft> _activities = [];
  final _previewTitleCtrl = TextEditingController();
  final _previewUnitCtrl = TextEditingController();
  final _previewAgendaCtrl = TextEditingController();
  final _previewImplCtrl = TextEditingController();
  final _previewResultCtrl = TextEditingController();
  final _previewNotesCtrl = TextEditingController();
  bool _showPreview = false;

  // Auto-save state
  String _autoSaveState = 'idle'; // idle | dirty | saving | saved | error
  String? _lastSavedAt;
  String? _saveErrorMsg;
  Timer? _debounceTimer;
  int _uploadingIdx = -1;
  bool _busyAction = false;

  @override
  void initState() {
    super.initState();
    _loadActiveProjects();
    _loadDay();
    if (_activeTab == 'riwayat') {
      _loadHistory();
    }
  }

  @override
  void didUpdateWidget(covariant DailyJournalScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialDate != null &&
        widget.initialDate!.isNotEmpty &&
        widget.initialDate != _activeDate) {
      _switchDate(widget.initialDate!);
    }
    if (widget.initialTab != null && widget.initialTab != _activeTab) {
      setState(() => _activeTab = widget.initialTab == 'riwayat' ? 'riwayat' : 'editor');
      if (_activeTab == 'riwayat') _loadHistory();
    }
  }

  @override
  void dispose() {
    _debounceTimer?.cancel();
    _searchCtrl.dispose();
    _previewTitleCtrl.dispose();
    _previewUnitCtrl.dispose();
    _previewAgendaCtrl.dispose();
    _previewImplCtrl.dispose();
    _previewResultCtrl.dispose();
    _previewNotesCtrl.dispose();
    for (final act in _activities) {
      act.dispose();
    }
    super.dispose();
  }

  Future<void> _loadActiveProjects() async {
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final list = await ref
          .read(projectsServiceProvider)
          .list(status: 'ACTIVE', studentId: studentId);
      if (mounted) setState(() => _activeProjects = list);
    } catch (_) {
      // Optional dropdown
    }
  }

  Future<void> _switchDate(String nextDate) async {
    _debounceTimer?.cancel();
    setState(() => _activeDate = nextDate);
    await _loadDay();
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: parseIsoDateLocal(_activeDate),
      firstDate: DateTime(2024, 1, 1),
      lastDate: DateTime(2030, 12, 31),
    );
    if (picked == null) return;
    await _switchDate(formatIsoDateLocal(picked));
  }

  Future<void> _loadDay() async {
    setState(() {
      _loadingDay = true;
      _dayError = null;
    });
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final res =
          await ref.read(journalsServiceProvider).getByDate(_activeDate, studentId);
      if (!mounted) return;
      _hydrateEditor(res);
      setState(() {
        _dayData = res;
        _loadingDay = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _dayError = getApiErrorMessage(e);
        _loadingDay = false;
      });
    }
  }

  void _hydrateEditor(JournalByDateResponse data) {
    _debounceTimer?.cancel();
    for (final act in _activities) {
      act.dispose();
    }
    _activities.clear();

    final j = data.journal;
    _journalId = j?.id;
    _status = j?.status ?? 'EMPTY';
    _autoSaveState = j != null ? 'saved' : 'idle';
    _saveErrorMsg = null;

    if (j != null && j.activities.isNotEmpty) {
      for (final a in j.activities) {
        _activities.add(
          _ActivityDraft(
            localKey: a.id,
            id: a.id,
            title: a.title,
            rawNote: a.rawNote,
            workUnit: a.workUnit ?? '',
            projectId: a.projectId ?? '',
            templateId: a.templateId ?? '',
            workResult: a.workResult ?? '',
            additionalNotes: a.additionalNotes ?? '',
            attachments: a.attachments,
            showOptional: (a.workResult?.isNotEmpty ?? false) ||
                (a.additionalNotes?.isNotEmpty ?? false) ||
                a.attachments.isNotEmpty,
          ),
        );
      }
      _previewTitleCtrl.text = j.title ?? j.activities.first.title;
      _previewUnitCtrl.text = j.workUnit ?? j.activities.first.workUnit ?? '';
      _previewAgendaCtrl.text = j.agenda.join('\n');
      _previewImplCtrl.text = j.implementation ?? '';
      _previewResultCtrl.text =
          j.workResult ?? j.activities.first.workResult ?? '';
      _previewNotesCtrl.text = j.journalNotes ?? '';
      _showPreview = true;
    } else {
      _activities.add(
        _ActivityDraft(localKey: DateTime.now().microsecondsSinceEpoch.toString()),
      );
      _previewTitleCtrl.clear();
      _previewUnitCtrl.clear();
      _previewAgendaCtrl.clear();
      _previewImplCtrl.clear();
      _previewResultCtrl.clear();
      _previewNotesCtrl.clear();
      _showPreview = false;
    }
  }

  Future<void> _loadHistory() async {
    setState(() {
      _loadingHistory = true;
      _historyError = null;
    });
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final res = await ref.read(journalsServiceProvider).list(
            search: _searchCtrl.text,
            status: _statusFilter.isEmpty ? null : _statusFilter,
            studentId: studentId,
            limit: 30,
          );
      if (!mounted) return;
      setState(() {
        _historyItems = res.items;
        _loadingHistory = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _historyError = getApiErrorMessage(e);
        _loadingHistory = false;
      });
    }
  }

  void _markDirty() {
    if (_status == 'COMPLETED' || _status == 'APPROVED') return;
    if (_autoSaveState != 'dirty') {
      setState(() => _autoSaveState = 'dirty');
    }
    _debounceTimer?.cancel();
    _debounceTimer = Timer(const Duration(milliseconds: 1500), () {
      _performSave();
    });
  }

  Map<String, dynamic> _buildPayload({String? overrideStatus}) {
    final validActs = _activities
        .where((a) => a.rawNoteCtrl.text.trim().isNotEmpty)
        .map((a) {
      final raw = a.rawNoteCtrl.text;
      final impl = _previewImplCtrl.text.trim().isNotEmpty
          ? _previewImplCtrl.text.trim()
          : raw.trim();
      final title = a.titleCtrl.text.trim().isNotEmpty
          ? a.titleCtrl.text.trim()
          : (_previewTitleCtrl.text.trim().isNotEmpty
              ? _previewTitleCtrl.text.trim()
              : raw.trim().substring(0, raw.trim().length.clamp(0, 75)));
      final unit = a.workUnitCtrl.text.trim().isNotEmpty
          ? a.workUnitCtrl.text.trim()
          : (_previewUnitCtrl.text.trim().isNotEmpty
              ? _previewUnitCtrl.text.trim()
              : null);
      final result = a.workResultCtrl.text.trim().isNotEmpty
          ? a.workResultCtrl.text.trim()
          : (_previewResultCtrl.text.trim().isNotEmpty
              ? _previewResultCtrl.text.trim()
              : null);

      return <String, dynamic>{
        if (a.id != null) 'id': a.id,
        'title': title,
        'rawNote': raw,
        'workUnit': unit,
        'structuredNote': impl,
        'implementation': impl,
        'workResult': result,
        'additionalNotes': a.additionalNotesCtrl.text.trim().isEmpty
            ? null
            : a.additionalNotesCtrl.text.trim(),
        'projectId': a.projectId.isEmpty ? null : a.projectId,
        'templateId': a.templateId.isEmpty ? null : a.templateId,
        'attachmentIds': a.attachments.map((att) => att.id).toList(),
      };
    }).toList();

    final agenda = _previewAgendaCtrl.text
        .split('\n')
        .map((e) => e.trim())
        .where((e) => e.isNotEmpty)
        .toList();

    final firstAct = validActs.isNotEmpty ? validActs.first : null;
    final combinedNotes = _previewImplCtrl.text.trim().isNotEmpty
        ? _previewImplCtrl.text.trim()
        : validActs.map((e) => e['rawNote'].toString().trim()).join('\n');

    return {
      if (overrideStatus != null) 'status': overrideStatus,
      'title': _previewTitleCtrl.text.trim().isNotEmpty
          ? _previewTitleCtrl.text.trim()
          : firstAct?['title'],
      'workUnit': _previewUnitCtrl.text.trim().isNotEmpty
          ? _previewUnitCtrl.text.trim()
          : firstAct?['workUnit'],
      'agenda': agenda,
      'implementation': combinedNotes.isEmpty ? null : combinedNotes,
      'workResult': _previewResultCtrl.text.trim().isNotEmpty
          ? _previewResultCtrl.text.trim()
          : firstAct?['workResult'],
      'journalNotes': _previewNotesCtrl.text.trim().isNotEmpty
          ? _previewNotesCtrl.text.trim()
          : (combinedNotes.isEmpty ? null : combinedNotes),
      'activities': validActs,
    };
  }

  Future<DailyJournalItem?> _performSave({String? overrideStatus}) async {
    final payload = _buildPayload(overrideStatus: overrideStatus);
    final acts = payload['activities'] as List;
    if (acts.isEmpty) {
      if (_autoSaveState == 'dirty') {
        setState(() => _autoSaveState = 'idle');
      }
      return null;
    }

    setState(() {
      _autoSaveState = 'saving';
      _saveErrorMsg = null;
    });

    try {
      final svc = ref.read(journalsServiceProvider);
      final studentId = ref.read(appSessionProvider).activeStudentId;
      DailyJournalItem saved;
      if (_journalId != null) {
        saved = await svc.update(_journalId!, payload);
      } else {
        saved = await svc.create({
          ...payload,
          'date': _activeDate,
          'status': overrideStatus ?? 'DRAFT',
        }, studentId);
      }

      if (!mounted) return saved;
      setState(() {
        _journalId = saved.id;
        _status = saved.status;
        _autoSaveState = 'saved';
        _lastSavedAt = DateTime.now().toIso8601String();
        for (int i = 0;
            i < _activities.length && i < saved.activities.length;
            i++) {
          _activities[i].id = saved.activities[i].id;
        }
        if (_previewTitleCtrl.text.isEmpty) {
          _previewTitleCtrl.text = saved.title ?? '';
        }
        if (_previewUnitCtrl.text.isEmpty) {
          _previewUnitCtrl.text = saved.workUnit ?? '';
        }
        if (_previewImplCtrl.text.isEmpty) {
          _previewImplCtrl.text = saved.implementation ?? '';
        }
      });
      ref.read(dataSyncProvider).invalidateJournalsAndDashboard();
      return saved;
    } catch (e) {
      if (mounted) {
        setState(() {
          _autoSaveState = 'error';
          _saveErrorMsg = getApiErrorMessage(e);
        });
      }
      return null;
    }
  }

  Future<void> _manualSaveDraft() async {
    final hasAny =
        _activities.any((a) => a.rawNoteCtrl.text.trim().isNotEmpty);
    if (!hasAny) {
      AppToast.error(
        context,
        'Isi minimal satu catatan kegiatan terlebih dahulu.',
      );
      return;
    }
    setState(() => _busyAction = true);
    final saved = await _performSave(overrideStatus: 'DRAFT');
    if (mounted) {
      setState(() {
        _busyAction = false;
        if (saved != null) _showPreview = true;
      });
      if (saved != null) AppToast.success(context, 'Draf jurnal tersimpan.');
    }
  }

  Future<void> _completeJournal() async {
    final hasAny =
        _activities.any((a) => a.rawNoteCtrl.text.trim().isNotEmpty);
    if (!hasAny) {
      AppToast.error(
        context,
        'Isi minimal satu catatan kegiatan terlebih dahulu.',
      );
      return;
    }
    final ok = await showObsidianConfirmDialog(
      context,
      title: 'Tandai Jurnal Selesai?',
      message:
          'Pastikan seluruh field Form-4 sudah sesuai pekerjaan nyatamu sebelum ditandai Selesai untuk ekspor DOCX.',
      confirmLabel: 'Ya, Tandai Selesai',
    );
    if (!ok || !mounted) return;

    setState(() => _busyAction = true);
    try {
      final latest = await _performSave(overrideStatus: 'DRAFT');
      if (latest == null) {
        if (mounted) setState(() => _busyAction = false);
        return;
      }
      final completed =
          await ref.read(journalsServiceProvider).complete(latest.id);
      if (!mounted) return;
      setState(() {
        _status = completed.status;
        _showPreview = true;
        _busyAction = false;
      });
      ref.read(dataSyncProvider).invalidateJournalsAndDashboard();
      AppToast.success(context, 'Jurnal ditandai Selesai!');
    } catch (e) {
      if (mounted) {
        setState(() => _busyAction = false);
        AppToast.error(context, getApiErrorMessage(e));
      }
    }
  }

  Future<void> _reviseJournal() async {
    if (_journalId == null) return;
    setState(() => _busyAction = true);
    try {
      final revised = await ref
          .read(journalsServiceProvider)
          .revise(_journalId!, 'Murid memperbarui catatan jurnal');
      if (!mounted) return;
      setState(() {
        _status = revised.status;
        _busyAction = false;
      });
      ref.read(dataSyncProvider).invalidateJournalsAndDashboard();
      AppToast.info(
        context,
        'Jurnal dibuka kembali dalam mode Draf untuk diperbarui.',
      );
    } catch (e) {
      if (mounted) {
        setState(() => _busyAction = false);
        AppToast.error(context, getApiErrorMessage(e));
      }
    }
  }

  Future<void> _pickAndUploadPhoto(int actIdx) async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
      maxWidth: 1600,
    );
    if (picked == null || !mounted) return;
    setState(() => _uploadingIdx = actIdx);
    try {
      final bytes = await picked.readAsBytes();
      final uploaded = await ref.read(attachmentsServiceProvider).uploadBytes(
            bytes: bytes,
            fileName: picked.name,
            activityId: _activities[actIdx].id,
          );
      if (!mounted) return;
      setState(() {
        _activities[actIdx].attachments.add(uploaded);
        _activities[actIdx].showOptional = true;
      });
      _markDirty();
      AppToast.success(context, 'Foto kegiatan berhasil diunggah.');
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    } finally {
      if (mounted) setState(() => _uploadingIdx = -1);
    }
  }

  Future<void> _removePhoto(int actIdx, AttachmentItem att) async {
    try {
      await ref.read(attachmentsServiceProvider).remove(att.id);
      if (!mounted) return;
      setState(() {
        _activities[actIdx]
            .attachments
            .removeWhere((element) => element.id == att.id);
      });
      _markDirty();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final todayIso = getLocalIsoDate();

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1200),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Page Header + Editor/Riwayat tabs
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 12,
                runSpacing: 12,
                children: [
                  const Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Jurnal Harian PKL',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w600,
                          letterSpacing: -0.4,
                        ),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'Catat kegiatan harian berdasarkan tanggal, rapikan isian Form-4 DOCX, dan simpan otomatis.',
                        style: TextStyle(
                          fontSize: 12.5,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: ObsidianPalette.surface,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: ObsidianPalette.borderStrong),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _TabPill(
                          icon: Icons.description_outlined,
                          label: 'Editor Harian',
                          selected: _activeTab == 'editor',
                          onTap: () => setState(() => _activeTab = 'editor'),
                        ),
                        _TabPill(
                          icon: Icons.history_rounded,
                          label: 'Riwayat Jurnal',
                          selected: _activeTab == 'riwayat',
                          onTap: () {
                            setState(() => _activeTab = 'riwayat');
                            _loadHistory();
                          },
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 18),

              if (_activeTab == 'riwayat')
                _buildHistoryView()
              else
                _buildEditorView(todayIso),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildEditorView(String todayIso) {
    final isLocked = _status == 'COMPLETED' || _status == 'APPROVED';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Active Date Bar
        MinimalSurface(
          padding: const EdgeInsets.all(16),
          child: Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 12,
            runSpacing: 12,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Tanggal Kegiatan Aktif',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: ObsidianPalette.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    formatIndonesianDate(_activeDate, includeWeekday: true),
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (_dayData != null) ...[
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      children: [
                        StatusPill(
                          label: _dayData!.scheduleLabel,
                          color: _dayData!.isWorkday
                              ? ObsidianPalette.emerald
                              : ObsidianPalette.amber,
                          showDot: false,
                        ),
                        if (_dayData!.journal != null)
                          const StatusPill(
                            label: 'Jurnal sudah tersedia • Mode Lanjutkan/Edit',
                            color: ObsidianPalette.cobalt,
                            showDot: false,
                          ),
                      ],
                    ),
                  ],
                ],
              ),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  OutlinedButton.icon(
                    onPressed: () =>
                        _switchDate(shiftIsoDate(_activeDate, -1)),
                    icon: const Icon(Icons.chevron_left_rounded, size: 17),
                    label: const Text('Kemarin'),
                  ),
                  OutlinedButton.icon(
                    onPressed: _pickDate,
                    icon: const Icon(Icons.calendar_today_outlined, size: 15),
                    label: Text(_activeDate),
                  ),
                  OutlinedButton.icon(
                    onPressed: () =>
                        _switchDate(shiftIsoDate(_activeDate, 1)),
                    icon: const Icon(Icons.chevron_right_rounded, size: 17),
                    label: const Text('Besok'),
                  ),
                  if (_activeDate != todayIso)
                    ElevatedButton(
                      onPressed: () => _switchDate(todayIso),
                      child: const Text('Hari Ini'),
                    ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        if (_loadingDay)
          const LoadingStateWidget(message: 'Memuat data jurnal tanggal ini...')
        else if (_dayError != null || _dayData == null)
          ErrorStateWidget(
            message: _dayError ?? 'Gagal memuat data tanggal.',
            onRetry: _loadDay,
          )
        else ...[
          if (!_dayData!.isWorkday) ...[
            MinimalSurface(
              padding: const EdgeInsets.all(14),
              borderRadius: 16,
              borderColor: ObsidianPalette.amber.withValues(alpha: 0.35),
              backgroundColor: ObsidianPalette.amber.withValues(alpha: 0.1),
              child: Text(
                'Informasi Kalender: Tanggal ${_dayData!.formattedDate} berstatus ${_dayData!.scheduleLabel}. Kamu tetap dapat mencatat kegiatan bila masuk lembur atau ada penugasan khusus.',
                style: const TextStyle(
                  fontSize: 12,
                  color: Color(0xFFFDE68A),
                ),
              ),
            ),
            const SizedBox(height: 14),
          ],

          // Auto-save & Status Bar
          MinimalSurface(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 12,
              runSpacing: 8,
              children: [
                Wrap(
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  children: [
                    JournalStatusBadge(status: _status),
                    Text(
                      _autoSaveState == 'saving'
                          ? 'Menyimpan...'
                          : _autoSaveState == 'dirty'
                              ? 'Perubahan belum tersimpan...'
                              : _autoSaveState == 'saved'
                                  ? 'Tersimpan${_lastSavedAt != null ? ' • ${formatTime24(_lastSavedAt)}' : ''}'
                                  : _autoSaveState == 'error'
                                      ? (_saveErrorMsg ?? 'Gagal menyimpan.')
                                      : 'Auto-save aktif saat mengetik',
                      style: TextStyle(
                        fontSize: 12,
                        color: _autoSaveState == 'error'
                            ? ObsidianPalette.rose
                            : _autoSaveState == 'saved'
                                ? ObsidianPalette.emerald
                                : ObsidianPalette.textSecondary,
                      ),
                    ),
                  ],
                ),
                if (isLocked)
                  OutlinedButton.icon(
                    onPressed: _busyAction ? null : _reviseJournal,
                    icon: const Icon(Icons.edit_outlined, size: 15),
                    label: const Text('Edit Ulang'),
                  )
                else
                  TextButton.icon(
                    onPressed: () =>
                        setState(() => _showPreview = !_showPreview),
                    icon: const Icon(Icons.visibility_outlined, size: 15),
                    label: Text(
                      _showPreview ? 'Tutup Form-4' : 'Preview Form-4',
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // Multi-Activity Cards
          ...List.generate(_activities.length, (idx) {
            final act = _activities[idx];
            return Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: MinimalSurface(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(
                          'Aktivitas #${idx + 1}',
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: ObsidianPalette.cobalt,
                          ),
                        ),
                        const Spacer(),
                        if (!isLocked)
                          OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 5,
                              ),
                            ),
                            onPressed: () => showWorkTemplateSelectorDialog(
                              context,
                              onSelect: (tpl) {
                                setState(() {
                                  act.templateId = tpl.id;
                                  if (act.titleCtrl.text.trim().isEmpty) {
                                    act.titleCtrl.text = tpl.name;
                                  }
                                  if (act.workUnitCtrl.text.trim().isEmpty &&
                                      tpl.defaultWorkUnit != null) {
                                    act.workUnitCtrl.text =
                                        tpl.defaultWorkUnit!;
                                  }
                                });
                                _markDirty();
                              },
                            ),
                            icon: const Icon(Icons.layers_outlined, size: 14),
                            label: const Text(
                              'Template',
                              style: TextStyle(fontSize: 11.5),
                            ),
                          ),
                        if (_activities.length > 1 && !isLocked)
                          IconButton(
                            onPressed: () {
                              setState(() {
                                act.dispose();
                                _activities.removeAt(idx);
                              });
                              _markDirty();
                            },
                            icon: const Icon(
                              Icons.delete_outline_rounded,
                              size: 18,
                              color: ObsidianPalette.rose,
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: act.rawNoteCtrl,
                      readOnly: isLocked,
                      maxLines: 3,
                      onChanged: (_) => _markDirty(),
                      decoration: const InputDecoration(
                        labelText: 'Catatan Singkat Pekerjaan *',
                        hintText:
                            'Ceritakan pekerjaan yang kamu lakukan hari ini...',
                      ),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: act.titleCtrl,
                            readOnly: isLocked,
                            onChanged: (_) => _markDirty(),
                            decoration: const InputDecoration(
                              labelText: 'Judul Kegiatan',
                              isDense: true,
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: TextField(
                            controller: act.workUnitCtrl,
                            readOnly: isLocked,
                            onChanged: (_) => _markDirty(),
                            decoration: const InputDecoration(
                              labelText: 'Unit Kerja / Bagian',
                              isDense: true,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (_activeProjects.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      DropdownButtonFormField<String>(
                        initialValue:
                            act.projectId.isEmpty ? null : act.projectId,
                        isDense: true,
                        dropdownColor: ObsidianPalette.surface,
                        decoration: const InputDecoration(
                          labelText: 'Proyek Terkait (opsional)',
                          isDense: true,
                        ),
                        items: [
                          const DropdownMenuItem(
                            value: '',
                            child: Text('Tanpa proyek khusus'),
                          ),
                          ..._activeProjects.map(
                            (p) => DropdownMenuItem(
                              value: p.id,
                              child: Text(p.name),
                            ),
                          ),
                        ],
                        onChanged: isLocked
                            ? null
                            : (v) {
                                setState(() => act.projectId = v ?? '');
                                _markDirty();
                              },
                      ),
                    ],
                    const SizedBox(height: 8),
                    InkWell(
                      onTap: () => setState(
                        () => act.showOptional = !act.showOptional,
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              act.showOptional
                                  ? Icons.expand_less_rounded
                                  : Icons.expand_more_rounded,
                              size: 18,
                              color: ObsidianPalette.cobalt,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              act.showOptional
                                  ? 'Sembunyikan Hasil & Foto'
                                  : 'Tambah Hasil Pekerjaan, Catatan & Foto Bukti (${act.attachments.length})',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: ObsidianPalette.cobalt,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    if (act.showOptional) ...[
                      const SizedBox(height: 10),
                      TextField(
                        controller: act.workResultCtrl,
                        readOnly: isLocked,
                        onChanged: (_) => _markDirty(),
                        decoration: const InputDecoration(
                          labelText: 'Hasil Pekerjaan (jika sudah diketahui)',
                          isDense: true,
                        ),
                      ),
                      const SizedBox(height: 10),
                      TextField(
                        controller: act.additionalNotesCtrl,
                        readOnly: isLocked,
                        maxLines: 2,
                        onChanged: (_) => _markDirty(),
                        decoration: const InputDecoration(
                          labelText: 'Catatan Tambahan',
                          isDense: true,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          const Text(
                            'Foto Kegiatan (otomatis tersedia untuk Form-5 Bagian C)',
                            style: TextStyle(
                              fontSize: 11.5,
                              color: ObsidianPalette.textSecondary,
                            ),
                          ),
                          const Spacer(),
                          if (!isLocked)
                            OutlinedButton.icon(
                              onPressed: _uploadingIdx == idx
                                  ? null
                                  : () => _pickAndUploadPhoto(idx),
                              icon: Icon(
                                _uploadingIdx == idx
                                    ? Icons.hourglass_top_rounded
                                    : Icons.add_photo_alternate_outlined,
                                size: 15,
                              ),
                              label: Text(
                                _uploadingIdx == idx
                                    ? 'Mengunggah...'
                                    : 'Upload Foto',
                                style: const TextStyle(fontSize: 11.5),
                              ),
                            ),
                        ],
                      ),
                      if (act.attachments.isNotEmpty) ...[
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          children: act.attachments
                              .map(
                                (att) => Stack(
                                  children: [
                                    ObsidianAttachmentThumb(
                                      attachmentId: att.id,
                                      fileUrl: att.fileUrl,
                                    ),
                                    if (!isLocked)
                                      Positioned(
                                        top: 4,
                                        right: 4,
                                        child: InkWell(
                                          onTap: () => _removePhoto(idx, att),
                                          child: Container(
                                            padding: const EdgeInsets.all(4),
                                            decoration: const BoxDecoration(
                                              color: Colors.black87,
                                              shape: BoxShape.circle,
                                            ),
                                            child: const Icon(
                                              Icons.close_rounded,
                                              size: 13,
                                              color: ObsidianPalette.rose,
                                            ),
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              )
                              .toList(),
                        ),
                      ],
                    ],
                  ],
                ),
              ),
            );
          }),

          if (!isLocked) ...[
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                OutlinedButton.icon(
                  onPressed: () {
                    setState(() {
                      _activities.add(
                        _ActivityDraft(
                          localKey:
                              DateTime.now().microsecondsSinceEpoch.toString(),
                        ),
                      );
                    });
                  },
                  icon: const Icon(Icons.add_rounded, size: 16),
                  label: const Text('Tambahkan Aktivitas Lain'),
                ),
                OutlinedButton.icon(
                  onPressed: _busyAction ? null : _manualSaveDraft,
                  icon: const Icon(Icons.save_outlined, size: 16),
                  label: const Text('Simpan Draf'),
                ),
                ElevatedButton.icon(
                  onPressed: _busyAction ? null : _completeJournal,
                  icon: const Icon(Icons.check_circle_outline_rounded, size: 16),
                  label: const Text('Tandai Jurnal Selesai'),
                ),
              ],
            ),
            const SizedBox(height: 16),
          ],

          if (_showPreview) ...[
            MinimalSurface(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Ringkasan Isian Tabel Jurnal Resmi (Form-4)',
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: ObsidianPalette.cobalt,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _previewTitleCtrl,
                          readOnly: isLocked,
                          onChanged: (_) => _markDirty(),
                          decoration: const InputDecoration(
                            labelText: 'Judul Kegiatan Utama',
                            isDense: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _previewUnitCtrl,
                          readOnly: isLocked,
                          onChanged: (_) => _markDirty(),
                          decoration: const InputDecoration(
                            labelText: 'Unit Kerja / Pekerjaan Form-4',
                            isDense: true,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _previewAgendaCtrl,
                    readOnly: isLocked,
                    maxLines: 2,
                    onChanged: (_) => _markDirty(),
                    decoration: const InputDecoration(
                      labelText: 'Agenda Kegiatan (satu poin per baris)',
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _previewImplCtrl,
                    readOnly: isLocked,
                    maxLines: 3,
                    onChanged: (_) => _markDirty(),
                    decoration: const InputDecoration(
                      labelText: 'Pelaksanaan Kegiatan Form-4',
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _previewResultCtrl,
                          readOnly: isLocked,
                          onChanged: (_) => _markDirty(),
                          decoration: const InputDecoration(
                            labelText: 'Hasil Pekerjaan',
                            isDense: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _previewNotesCtrl,
                          readOnly: isLocked,
                          onChanged: (_) => _markDirty(),
                          decoration: const InputDecoration(
                            labelText: 'Catatan Jurnal Tambahan',
                            isDense: true,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 24),
        ],
      ],
    );
  }

  Widget _buildHistoryView() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MinimalSurface(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Expanded(
                flex: 3,
                child: TextField(
                  controller: _searchCtrl,
                  onSubmitted: (_) => _loadHistory(),
                  decoration: InputDecoration(
                    hintText: 'Cari judul kegiatan atau isi pekerjaan...',
                    prefixIcon: const Icon(Icons.search_rounded, size: 18),
                    isDense: true,
                    suffixIcon: IconButton(
                      onPressed: _loadHistory,
                      icon: const Icon(Icons.arrow_forward_rounded, size: 17),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                flex: 2,
                child: DropdownButtonFormField<String>(
                  initialValue: _statusFilter,
                  isDense: true,
                  dropdownColor: ObsidianPalette.surface,
                  decoration: const InputDecoration(
                    labelText: 'Status',
                    isDense: true,
                  ),
                  items: const [
                    DropdownMenuItem(value: '', child: Text('Semua Status')),
                    DropdownMenuItem(value: 'DRAFT', child: Text('Draf')),
                    DropdownMenuItem(
                      value: 'REVIEW_REQUIRED',
                      child: Text('Perlu Diperiksa'),
                    ),
                    DropdownMenuItem(
                      value: 'COMPLETED',
                      child: Text('Selesai'),
                    ),
                  ],
                  onChanged: (v) {
                    setState(() => _statusFilter = v ?? '');
                    _loadHistory();
                  },
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        if (_loadingHistory)
          const LoadingStateWidget(message: 'Memuat riwayat jurnal...')
        else if (_historyError != null)
          ErrorStateWidget(message: _historyError!, onRetry: _loadHistory)
        else if (_historyItems.isEmpty)
          const EmptyStateWidget(
            title: 'Belum Ada Jurnal yang Sesuai',
            description:
                'Ubah kata kunci pencarian atau mulai catat jurnal harianmu di tab Editor Harian.',
          )
        else
          ..._historyItems.map(
            (j) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: InkWell(
                onTap: () {
                  setState(() => _activeTab = 'editor');
                  _switchDate(j.date);
                },
                borderRadius: BorderRadius.circular(20),
                child: MinimalSurface(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Text(
                            j.formattedDate ?? formatIndonesianDate(j.date),
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: ObsidianPalette.cobalt,
                            ),
                          ),
                          JournalStatusBadge(status: j.status),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        j.title ?? 'Kegiatan PKL Harian',
                        style: const TextStyle(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      if ((j.implementation ?? '').isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(
                          j.implementation!,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 12,
                            color: ObsidianPalette.textSecondary,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _TabPill extends StatelessWidget {
  const _TabPill({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
        decoration: BoxDecoration(
          color: selected ? ObsidianPalette.primaryWhite : Colors.transparent,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: 14,
              color: selected
                  ? ObsidianPalette.primaryInk
                  : ObsidianPalette.textSecondary,
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: selected
                    ? ObsidianPalette.primaryInk
                    : ObsidianPalette.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
