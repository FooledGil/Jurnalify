import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../models/models.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';
import '../../widgets/work_template_sheet.dart';

class QuickJournalEntryCard extends ConsumerStatefulWidget {
  const QuickJournalEntryCard({
    super.key,
    required this.todayLocal,
    required this.formattedToday,
    required this.scheduleLabel,
    required this.isWorkday,
    this.existingTodayJournal,
  });

  final String todayLocal;
  final String formattedToday;
  final String scheduleLabel;
  final bool isWorkday;
  final DailyJournalItem? existingTodayJournal;

  @override
  ConsumerState<QuickJournalEntryCard> createState() =>
      _QuickJournalEntryCardState();
}

class _QuickJournalEntryCardState extends ConsumerState<QuickJournalEntryCard> {
  final _rawNoteCtrl = TextEditingController();
  final _titleCtrl = TextEditingController();
  final _workUnitCtrl = TextEditingController();
  final _agendaCtrl = TextEditingController();
  final _implementationCtrl = TextEditingController();
  final _workResultCtrl = TextEditingController();
  final _journalNotesCtrl = TextEditingController();

  List<ProjectItem> _activeProjects = const [];
  String _selectedProjectId = '';
  WorkTemplateItem? _selectedTemplate;
  DailyJournalItem? _savedJournal;
  bool _showPreview = false;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _syncFromExisting(widget.existingTodayJournal);
    _loadActiveProjects();
  }

  @override
  void didUpdateWidget(covariant QuickJournalEntryCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.existingTodayJournal?.id !=
            widget.existingTodayJournal?.id ||
        oldWidget.existingTodayJournal?.status !=
            widget.existingTodayJournal?.status) {
      _syncFromExisting(widget.existingTodayJournal);
    }
  }

  @override
  void dispose() {
    for (final c in [
      _rawNoteCtrl,
      _titleCtrl,
      _workUnitCtrl,
      _agendaCtrl,
      _implementationCtrl,
      _workResultCtrl,
      _journalNotesCtrl,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  void _syncFromExisting(DailyJournalItem? journal) {
    _savedJournal = journal;
    if (journal == null) return;
    final first =
        journal.activities.isNotEmpty ? journal.activities.first : null;
    _rawNoteCtrl.text = first?.rawNote ?? '';
    _selectedProjectId = first?.projectId ?? '';
    _titleCtrl.text = journal.title ?? first?.title ?? '';
    _workUnitCtrl.text = journal.workUnit ?? first?.workUnit ?? '';
    _agendaCtrl.text = journal.agenda.join('\n');
    _implementationCtrl.text = journal.implementation ?? '';
    _workResultCtrl.text = journal.workResult ?? first?.workResult ?? '';
    _journalNotesCtrl.text = journal.journalNotes ?? '';
    _showPreview = true;
  }

  Future<void> _loadActiveProjects() async {
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final projects = await ref
          .read(projectsServiceProvider)
          .list(status: 'ACTIVE', studentId: studentId);
      if (mounted) {
        setState(() => _activeProjects = projects);
      }
    } catch (_) {
      // Ignore optional dropdown load failure
    }
  }

  Future<DailyJournalItem> _persistJournal(String nextStatus) async {
    final svc = ref.read(journalsServiceProvider);
    final studentId = ref.read(appSessionProvider).activeStudentId;
    final rawNote = _rawNoteCtrl.text.trim();
    final matchedProjects =
        _activeProjects.where((p) => p.id == _selectedProjectId);
    final selectedProject =
        matchedProjects.isEmpty ? null : matchedProjects.first;
    final agendaLines = _agendaCtrl.text
        .split('\n')
        .map((e) => e.trim())
        .where((e) => e.isNotEmpty)
        .toList();

    final titleFallback = _titleCtrl.text.trim().isNotEmpty
        ? _titleCtrl.text.trim()
        : (rawNote.isNotEmpty
            ? rawNote.substring(0, rawNote.length.clamp(0, 75))
            : 'Kegiatan PKL Harian');
    final workUnitFallback = _workUnitCtrl.text.trim().isNotEmpty
        ? _workUnitCtrl.text.trim()
        : (_selectedTemplate?.defaultWorkUnit ??
            selectedProject?.workUnit ??
            'Umum');
    final implFallback = _implementationCtrl.text.trim().isNotEmpty
        ? _implementationCtrl.text.trim()
        : (rawNote.isNotEmpty ? rawNote : titleFallback);
    final workResultVal = _workResultCtrl.text.trim().isEmpty
        ? null
        : _workResultCtrl.text.trim();
    final journalNotesVal = _journalNotesCtrl.text.trim().isEmpty
        ? implFallback
        : _journalNotesCtrl.text.trim();

    final existingActId = (_savedJournal?.activities.isNotEmpty ?? false)
        ? _savedJournal!.activities.first.id
        : null;

    final activityPayload = <String, dynamic>{
      if (existingActId != null) 'id': existingActId,
      'title': titleFallback,
      'rawNote': rawNote.isNotEmpty ? rawNote : titleFallback,
      'workUnit': workUnitFallback,
      'structuredNote': implFallback,
      'agenda': agendaLines,
      'implementation': implFallback,
      'workResult': workResultVal,
      'projectId': _selectedProjectId.isEmpty ? null : _selectedProjectId,
      'templateId': _selectedTemplate?.id,
    };

    if (_savedJournal != null) {
      return svc.update(_savedJournal!.id, {
        'status': nextStatus,
        'title': titleFallback,
        'workUnit': workUnitFallback,
        'agenda': agendaLines,
        'implementation': implFallback,
        'workResult': workResultVal,
        'journalNotes': journalNotesVal,
        'activities': [activityPayload],
      });
    }

    return svc.create({
      'date': widget.todayLocal,
      'status': nextStatus,
      'title': titleFallback,
      'workUnit': workUnitFallback,
      'agenda': agendaLines,
      'implementation': implFallback,
      'workResult': workResultVal,
      'journalNotes': journalNotesVal,
      'activities': [activityPayload],
    }, studentId);
  }

  Future<void> _saveDraft() async {
    if (_rawNoteCtrl.text.trim().isEmpty && _titleCtrl.text.trim().isEmpty) {
      AppToast.error(context, 'Tuliskan catatan pekerjaanmu terlebih dahulu.');
      return;
    }
    setState(() => _saving = true);
    try {
      final res = await _persistJournal('DRAFT');
      if (!mounted) return;
      setState(() {
        _savedJournal = res;
        _showPreview = true;
        if (_titleCtrl.text.isEmpty) _titleCtrl.text = res.title ?? '';
        if (_workUnitCtrl.text.isEmpty) {
          _workUnitCtrl.text = res.workUnit ?? '';
        }
        if (_implementationCtrl.text.isEmpty) {
          _implementationCtrl.text = res.implementation ?? '';
        }
      });
      ref.read(dataSyncProvider).invalidateJournalsAndDashboard();
      AppToast.success(context, 'Draf jurnal hari ini tersimpan.');
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _saveAndComplete() async {
    if (_rawNoteCtrl.text.trim().isEmpty && _titleCtrl.text.trim().isEmpty) {
      AppToast.error(context, 'Tuliskan catatan pekerjaanmu terlebih dahulu.');
      return;
    }
    final ok = await showObsidianConfirmDialog(
      context,
      title: 'Tandai Jurnal Hari Ini Selesai?',
      message:
          'Pastikan judul kegiatan, unit kerja, dan uraian pekerjaan sudah akurat sesuai pekerjaan nyata sebelum ditandai Selesai untuk ekspor DOCX.',
      confirmLabel: 'Ya, Tandai Selesai',
    );
    if (!ok || !mounted) return;

    setState(() => _saving = true);
    try {
      final latest = await _persistJournal('DRAFT');
      final completed =
          await ref.read(journalsServiceProvider).complete(latest.id);
      if (!mounted) return;
      setState(() {
        _savedJournal = completed;
        _showPreview = true;
      });
      ref.read(dataSyncProvider).invalidateJournalsAndDashboard();
      AppToast.success(context, 'Jurnal hari ini ditandai Selesai!');
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final currentStatus = _savedJournal?.status ?? 'EMPTY';

    return MinimalSurface(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 10,
            runSpacing: 8,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 8,
                    children: [
                      const Text(
                        'Catatan Cepat Jurnal Hari Ini',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      JournalStatusBadge(status: currentStatus),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 8,
                    children: [
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.calendar_today_outlined,
                            size: 13,
                            color: ObsidianPalette.cobalt,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            widget.formattedToday,
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                      StatusPill(
                        label: widget.scheduleLabel,
                        color: widget.isWorkday
                            ? ObsidianPalette.emerald
                            : ObsidianPalette.textSecondary,
                        showDot: false,
                      ),
                    ],
                  ),
                ],
              ),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 7,
                  ),
                ),
                onPressed: () =>
                    context.go('/jurnal?date=${widget.todayLocal}'),
                icon: const Icon(Icons.open_in_new_rounded, size: 14),
                label: const Text(
                  'Editor Lengkap',
                  style: TextStyle(fontSize: 12),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Template & Project Controls
          Wrap(
            spacing: 10,
            runSpacing: 10,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              OutlinedButton.icon(
                onPressed: () => showWorkTemplateSelectorDialog(
                  context,
                  onSelect: (tpl) {
                    setState(() {
                      _selectedTemplate = tpl;
                      if (_workUnitCtrl.text.trim().isEmpty &&
                          tpl.defaultWorkUnit != null) {
                        _workUnitCtrl.text = tpl.defaultWorkUnit!;
                      }
                      if (_titleCtrl.text.trim().isEmpty) {
                        _titleCtrl.text = tpl.name;
                      }
                    });
                  },
                ),
                icon: const Icon(
                  Icons.layers_outlined,
                  size: 15,
                  color: ObsidianPalette.cobalt,
                ),
                label: Text(
                  _selectedTemplate != null
                      ? 'Template: ${_selectedTemplate!.name}'
                      : 'Pilih Template Kegiatan',
                  style: const TextStyle(fontSize: 12),
                ),
              ),
              if (_activeProjects.isNotEmpty)
                SizedBox(
                  width: 240,
                  child: DropdownButtonFormField<String>(
                    initialValue: _selectedProjectId.isEmpty
                        ? null
                        : _selectedProjectId,
                    isDense: true,
                    dropdownColor: ObsidianPalette.surface,
                    decoration: const InputDecoration(
                      labelText: 'Proyek Aktif (opsional)',
                      contentPadding: EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 10,
                      ),
                    ),
                    items: [
                      const DropdownMenuItem(
                        value: '',
                        child: Text('Tanpa Proyek Khusus'),
                      ),
                      ..._activeProjects.map(
                        (p) => DropdownMenuItem(
                          value: p.id,
                          child: Text(
                            p.name,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ),
                    ],
                    onChanged: (v) {
                      setState(() => _selectedProjectId = v ?? '');
                      final matched = _activeProjects
                          .where((p) => p.id == _selectedProjectId);
                      final proj = matched.isEmpty ? null : matched.first;
                      if (proj != null &&
                          _workUnitCtrl.text.trim().isEmpty &&
                          proj.workUnit != null) {
                        _workUnitCtrl.text = proj.workUnit!;
                      }
                    },
                  ),
                ),
            ],
          ),

          if (_selectedTemplate?.promptHint != null &&
              _selectedTemplate!.promptHint!.isNotEmpty) ...[
            const SizedBox(height: 10),
            BentoWell(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              child: Text(
                'Panduan Template: ${_selectedTemplate!.promptHint}',
                style: const TextStyle(
                  fontSize: 11.5,
                  color: ObsidianPalette.cobalt,
                ),
              ),
            ),
          ],

          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _titleCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Judul Kegiatan',
                    hintText: 'Mis. Pengembangan komponen navbar',
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _workUnitCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Unit Kerja / Bagian',
                    hintText: 'Mis. Tim Frontend',
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _rawNoteCtrl,
            maxLines: 4,
            decoration: const InputDecoration(
              labelText: 'Catatan Pekerjaan Hari Ini',
              hintText: 'Ceritakan pekerjaan yang kamu lakukan hari ini...',
            ),
          ),

          const SizedBox(height: 14),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              OutlinedButton.icon(
                onPressed: _saving ? null : _saveDraft,
                icon: const Icon(Icons.save_outlined, size: 15),
                label: Text(_saving ? 'Menyimpan...' : 'Simpan Draf'),
              ),
              ElevatedButton.icon(
                onPressed: _saving ? null : _saveAndComplete,
                icon: const Icon(Icons.check_circle_outline_rounded, size: 16),
                label: const Text('Simpan & Selesaikan Jurnal'),
              ),
              TextButton.icon(
                onPressed: () => setState(() => _showPreview = !_showPreview),
                icon: const Icon(Icons.visibility_outlined, size: 15),
                label: Text(
                  _showPreview ? 'Tutup Panel Form-4' : 'Lihat Panel Form-4',
                ),
              ),
            ],
          ),

          if (_showPreview) ...[
            const SizedBox(height: 16),
            BentoWell(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Ringkasan Isian Form-4 (Siap Cetak DOCX)',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: ObsidianPalette.cobalt,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Seluruh kolom di bawah dapat disesuaikan langsung dan akan tercetak pada tabel Jurnal Kegiatan PKL.',
                    style: TextStyle(
                      fontSize: 11.5,
                      color: ObsidianPalette.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _agendaCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Agenda Kegiatan (satu poin per baris)',
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _implementationCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(
                      labelText: 'Uraian Pelaksanaan / Catatan Form-4',
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _workResultCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Hasil Pekerjaan',
                            isDense: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _journalNotesCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Catatan Tambahan Jurnal',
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
        ],
      ),
    );
  }
}
