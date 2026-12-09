import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/network/api_client.dart';
import '../core/theme/obsidian_theme.dart';
import '../core/utils/app_toast.dart';
import '../models/models.dart';
import '../providers/app_providers.dart';
import 'obsidian_widgets.dart';

Future<void> showWorkTemplateSelectorDialog(
  BuildContext context, {
  required void Function(WorkTemplateItem template) onSelect,
}) {
  return showDialog<void>(
    context: context,
    builder: (_) => WorkTemplateSelectorDialog(onSelect: onSelect),
  );
}

class WorkTemplateSelectorDialog extends ConsumerStatefulWidget {
  const WorkTemplateSelectorDialog({super.key, required this.onSelect});

  final void Function(WorkTemplateItem template) onSelect;

  @override
  ConsumerState<WorkTemplateSelectorDialog> createState() =>
      _WorkTemplateSelectorDialogState();
}

class _WorkTemplateSelectorDialogState
    extends ConsumerState<WorkTemplateSelectorDialog> {
  String _search = '';
  bool _loading = true;
  String? _error;
  List<WorkTemplateItem> _templates = const [];

  bool _creating = false;
  WorkTemplateItem? _editing;
  bool _saving = false;

  final _nameCtrl = TextEditingController();
  String _category = 'Pengembangan';
  final _unitCtrl = TextEditingController();
  final _hintCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _unitCtrl.dispose();
    _hintCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final list = await ref.read(templatesServiceProvider).list(studentId);
      if (!mounted) return;
      setState(() {
        _templates = list;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = getApiErrorMessage(e);
        _loading = false;
      });
    }
  }

  void _resetForm() {
    setState(() {
      _creating = false;
      _editing = null;
      _nameCtrl.clear();
      _category = 'Pengembangan';
      _unitCtrl.clear();
      _hintCtrl.clear();
    });
  }

  void _startEdit(WorkTemplateItem tpl) {
    setState(() {
      _editing = tpl;
      _creating = true;
      _nameCtrl.text = tpl.name;
      _category = tpl.category;
      _unitCtrl.text = tpl.defaultWorkUnit ?? '';
      _hintCtrl.text = tpl.promptHint ?? '';
    });
  }

  Future<void> _saveForm() async {
    if (_nameCtrl.text.trim().isEmpty) {
      AppToast.error(context, 'Nama template wajib diisi.');
      return;
    }
    setState(() => _saving = true);
    try {
      final svc = ref.read(templatesServiceProvider);
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final payload = {
        'name': _nameCtrl.text.trim(),
        'category': _category,
        'defaultWorkUnit':
            _unitCtrl.text.trim().isEmpty ? null : _unitCtrl.text.trim(),
        'promptHint':
            _hintCtrl.text.trim().isEmpty ? null : _hintCtrl.text.trim(),
      };
      if (_editing != null) {
        await svc.update(_editing!.id, payload);
      } else {
        await svc.create(payload, studentId);
      }
      if (!mounted) return;
      AppToast.success(
        context,
        _editing != null ? 'Template diperbarui' : 'Template baru ditambahkan',
      );
      _resetForm();
      ref.read(dataSyncProvider).invalidateTemplates();
      await _load();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _deleteTemplate(WorkTemplateItem tpl) async {
    final ok = await showObsidianConfirmDialog(
      context,
      title: 'Hapus Template',
      message: 'Yakin ingin menghapus template "${tpl.name}"?',
      confirmLabel: 'Hapus',
      destructive: true,
    );
    if (!ok || !mounted) return;
    try {
      await ref.read(templatesServiceProvider).remove(tpl.id);
      if (!mounted) return;
      AppToast.success(context, 'Template dihapus');
      ref.read(dataSyncProvider).invalidateTemplates();
      await _load();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _templates
        .where(
          (t) =>
              t.name.toLowerCase().contains(_search.toLowerCase()) ||
              t.category.toLowerCase().contains(_search.toLowerCase()),
        )
        .toList();

    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 680, maxHeight: 620),
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 12, 12),
              child: Row(
                children: [
                  const Icon(
                    Icons.layers_rounded,
                    color: ObsidianPalette.cobalt,
                    size: 20,
                  ),
                  const SizedBox(width: 10),
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Pilih Template Kegiatan',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        Text(
                          'Mempercepat pengisian jenis pekerjaan, tetap lengkapi detail pekerjaan nyatamu.',
                          style: TextStyle(
                            fontSize: 11.5,
                            color: ObsidianPalette.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close_rounded, size: 20),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      onChanged: (v) => setState(() => _search = v),
                      decoration: const InputDecoration(
                        hintText: 'Cari template...',
                        prefixIcon: Icon(Icons.search_rounded, size: 18),
                        isDense: true,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  if (!_creating)
                    OutlinedButton.icon(
                      onPressed: () => setState(() => _creating = true),
                      icon: const Icon(Icons.add_rounded, size: 16),
                      label: const Text('Template Baru'),
                    ),
                ],
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                child: Column(
                  children: [
                    if (_creating) ...[
                      BentoWell(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _editing != null
                                  ? 'Edit Template Pribadi'
                                  : 'Buat Template Pribadi',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 10),
                            TextField(
                              controller: _nameCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Nama Template *',
                                isDense: true,
                              ),
                            ),
                            const SizedBox(height: 10),
                            DropdownButtonFormField<String>(
                              initialValue: _category,
                              decoration: const InputDecoration(
                                labelText: 'Kategori',
                                isDense: true,
                              ),
                              dropdownColor: ObsidianPalette.surface,
                              items: const [
                                'Pembelajaran',
                                'Pengembangan',
                                'Pemeliharaan',
                                'Pengujian',
                                'Dokumentasi',
                                'Koordinasi',
                                'Lainnya',
                              ]
                                  .map(
                                    (c) => DropdownMenuItem(
                                      value: c,
                                      child: Text(c),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (v) {
                                if (v != null) setState(() => _category = v);
                              },
                            ),
                            const SizedBox(height: 10),
                            TextField(
                              controller: _unitCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Unit Kerja Default',
                                isDense: true,
                              ),
                            ),
                            const SizedBox(height: 10),
                            TextField(
                              controller: _hintCtrl,
                              maxLines: 2,
                              decoration: const InputDecoration(
                                labelText: 'Panduan Pengisian',
                                isDense: true,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.end,
                              children: [
                                OutlinedButton(
                                  onPressed: _saving ? null : _resetForm,
                                  child: const Text('Batal'),
                                ),
                                const SizedBox(width: 8),
                                ElevatedButton(
                                  onPressed: _saving ? null : _saveForm,
                                  child: Text(
                                    _saving ? 'Menyimpan...' : 'Simpan',
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],
                    if (_loading)
                      const LoadingStateWidget(compact: true)
                    else if (_error != null)
                      ErrorStateWidget(message: _error!, onRetry: _load)
                    else if (filtered.isEmpty)
                      const Padding(
                        padding: EdgeInsets.symmetric(vertical: 28),
                        child: Text(
                          'Tidak ada template yang cocok.',
                          style: TextStyle(
                            color: ObsidianPalette.textSecondary,
                            fontSize: 13,
                          ),
                        ),
                      )
                    else
                      ...filtered.map(
                        (tpl) => Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          decoration: BoxDecoration(
                            color: ObsidianPalette.well,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: ObsidianPalette.border),
                          ),
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  StatusPill(
                                    label: tpl.category,
                                    color: ObsidianPalette.cobalt,
                                    showDot: false,
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    tpl.isSystem ? 'Bawaan' : 'Milikmu',
                                    style: const TextStyle(
                                      fontSize: 10.5,
                                      color: ObsidianPalette.textMuted,
                                    ),
                                  ),
                                  const Spacer(),
                                  if (!tpl.isSystem) ...[
                                    IconButton(
                                      visualDensity: VisualDensity.compact,
                                      icon: const Icon(
                                        Icons.edit_outlined,
                                        size: 16,
                                      ),
                                      onPressed: () => _startEdit(tpl),
                                    ),
                                    IconButton(
                                      visualDensity: VisualDensity.compact,
                                      icon: const Icon(
                                        Icons.delete_outline_rounded,
                                        size: 16,
                                        color: ObsidianPalette.rose,
                                      ),
                                      onPressed: () => _deleteTemplate(tpl),
                                    ),
                                  ],
                                ],
                              ),
                              const SizedBox(height: 6),
                              Text(
                                tpl.name,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                  fontSize: 14,
                                ),
                              ),
                              if (tpl.defaultWorkUnit != null &&
                                  tpl.defaultWorkUnit!.isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(top: 2),
                                  child: Text(
                                    'Unit: ${tpl.defaultWorkUnit}',
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      color: ObsidianPalette.cobalt,
                                    ),
                                  ),
                                ),
                              if (tpl.promptHint != null &&
                                  tpl.promptHint!.isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(top: 4),
                                  child: Text(
                                    tpl.promptHint!,
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      color: ObsidianPalette.textSecondary,
                                    ),
                                  ),
                                ),
                              const SizedBox(height: 10),
                              SizedBox(
                                width: double.infinity,
                                child: OutlinedButton(
                                  onPressed: () {
                                    widget.onSelect(tpl);
                                    Navigator.of(context).pop();
                                  },
                                  child: const Text('Gunakan Template Ini'),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
