import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../core/utils/date_format_id.dart';
import '../../models/models.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';
import '../../widgets/work_template_sheet.dart';

class WorkHistoryScreen extends ConsumerStatefulWidget {
  const WorkHistoryScreen({super.key});

  @override
  ConsumerState<WorkHistoryScreen> createState() => _WorkHistoryScreenState();
}

class _WorkHistoryScreenState extends ConsumerState<WorkHistoryScreen> {
  String _statusFilter = '';
  bool _loading = true;
  String? _error;
  List<ProjectItem> _projects = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final items = await ref.read(projectsServiceProvider).list(
            status: _statusFilter.isEmpty ? null : _statusFilter,
            studentId: studentId,
          );
      if (!mounted) return;
      setState(() {
        _projects = items;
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

  Future<void> _openProjectDialog([ProjectItem? existing]) async {
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final unitCtrl = TextEditingController(text: existing?.workUnit ?? '');
    final descCtrl = TextEditingController(text: existing?.description ?? '');
    String startDate = existing?.startDate ?? getLocalIsoDate();
    String status = existing?.status ?? 'ACTIVE';

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: Text(existing != null ? 'Edit Proyek' : 'Proyek Pekerjaan Baru'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Nama Proyek *',
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: unitCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Unit Kerja / Bagian',
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 10),
                InkWell(
                  onTap: () async {
                    final picked = await showDatePicker(
                      context: ctx,
                      initialDate: parseIsoDateLocal(startDate),
                      firstDate: DateTime(2024, 1, 1),
                      lastDate: DateTime(2030, 12, 31),
                    );
                    if (picked != null) {
                      setModalState(
                        () => startDate = formatIsoDateLocal(picked),
                      );
                    }
                  },
                  child: InputDecorator(
                    decoration: const InputDecoration(
                      labelText: 'Tanggal Mulai',
                      suffixIcon:
                          Icon(Icons.calendar_today_outlined, size: 16),
                      isDense: true,
                    ),
                    child: Text(startDate),
                  ),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: status,
                  dropdownColor: ObsidianPalette.surface,
                  decoration: const InputDecoration(
                    labelText: 'Status Proyek',
                    isDense: true,
                  ),
                  items: const [
                    DropdownMenuItem(value: 'ACTIVE', child: Text('Aktif')),
                    DropdownMenuItem(
                      value: 'COMPLETED',
                      child: Text('Selesai'),
                    ),
                    DropdownMenuItem(
                      value: 'ARCHIVED',
                      child: Text('Diarsipkan'),
                    ),
                  ],
                  onChanged: (v) {
                    if (v != null) setModalState(() => status = v);
                  },
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: descCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'Deskripsi Proyek',
                    isDense: true,
                  ),
                ),
              ],
            ),
          ),
          actions: [
            OutlinedButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Batal'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('Simpan'),
            ),
          ],
        ),
      ),
    );

    final nameVal = nameCtrl.text.trim();
    final unitVal = unitCtrl.text.trim();
    final descVal = descCtrl.text.trim();
    nameCtrl.dispose();
    unitCtrl.dispose();
    descCtrl.dispose();

    if (ok != true || !mounted) return;
    if (nameVal.isEmpty) {
      AppToast.error(context, 'Nama proyek wajib diisi.');
      return;
    }

    try {
      final svc = ref.read(projectsServiceProvider);
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final payload = {
        'name': nameVal,
        'description': descVal.isEmpty ? null : descVal,
        'workUnit': unitVal.isEmpty ? null : unitVal,
        'startDate': startDate,
        'status': status,
      };
      if (existing != null) {
        await svc.update(existing.id, payload);
      } else {
        await svc.create(payload, studentId);
      }
      if (!mounted) return;
      AppToast.success(
        context,
        existing != null
            ? 'Proyek berhasil diperbarui'
            : 'Proyek baru berhasil dibuat',
      );
      ref.read(dataSyncProvider).invalidateProjects();
      await _load();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    }
  }

  Future<void> _deleteProject(ProjectItem proj) async {
    final ok = await showObsidianConfirmDialog(
      context,
      title: 'Hapus Proyek',
      message: 'Yakin ingin menghapus proyek "${proj.name}"?',
      confirmLabel: 'Hapus',
      destructive: true,
    );
    if (!ok || !mounted) return;
    try {
      await ref.read(projectsServiceProvider).remove(proj.id);
      if (!mounted) return;
      AppToast.success(context, 'Proyek berhasil dihapus.');
      ref.read(dataSyncProvider).invalidateProjects();
      await _load();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1120),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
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
                        'Riwayat Pekerjaan & Proyek',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'Kelola proyek jangka panjang dan template kegiatan agar konteks harian tetap rapi.',
                        style: TextStyle(
                          fontSize: 12.5,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      OutlinedButton.icon(
                        onPressed: () => showWorkTemplateSelectorDialog(
                          context,
                          onSelect: (tpl) {
                            AppToast.info(
                              context,
                              'Template "${tpl.name}" siap dipilih di halaman Jurnal.',
                            );
                          },
                        ),
                        icon: const Icon(Icons.layers_outlined, size: 15),
                        label: const Text('Kelola Template'),
                      ),
                      ElevatedButton.icon(
                        onPressed: () => _openProjectDialog(),
                        icon: const Icon(Icons.add_rounded, size: 16),
                        label: const Text('Buat Proyek'),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 16),

              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: const [
                  ('', 'Semua'),
                  ('ACTIVE', 'Aktif'),
                  ('COMPLETED', 'Selesai'),
                  ('ARCHIVED', 'Diarsipkan'),
                ].map((opt) {
                  final active = _statusFilter == opt.$1;
                  return ChoiceChip(
                    label: Text(opt.$2),
                    selected: active,
                    selectedColor: ObsidianPalette.primaryWhite,
                    backgroundColor: ObsidianPalette.surface,
                    labelStyle: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: active
                          ? ObsidianPalette.primaryInk
                          : ObsidianPalette.textSecondary,
                    ),
                    onSelected: (_) {
                      setState(() => _statusFilter = opt.$1);
                      _load();
                    },
                  );
                }).toList(),
              ),
              const SizedBox(height: 16),

              if (_loading)
                const LoadingStateWidget(message: 'Memuat daftar proyek...')
              else if (_error != null)
                ErrorStateWidget(message: _error!, onRetry: _load)
              else if (_projects.isEmpty)
                EmptyStateWidget(
                  icon: Icons.folder_copy_outlined,
                  title: 'Belum Ada Proyek PKL',
                  description:
                      'Buat proyek untuk pekerjaan lebih dari 1 hari agar setiap aktivitas harianmu terhubung rapi.',
                  action: ElevatedButton.icon(
                    onPressed: () => _openProjectDialog(),
                    icon: const Icon(Icons.add_rounded, size: 16),
                    label: const Text('Buat Proyek Pertama'),
                  ),
                )
              else
                ..._projects.map((p) {
                  final statusColor = p.status == 'ACTIVE'
                      ? ObsidianPalette.emerald
                      : p.status == 'COMPLETED'
                          ? ObsidianPalette.cobalt
                          : ObsidianPalette.textMuted;
                  final statusLabel = p.status == 'ACTIVE'
                      ? 'Aktif'
                      : p.status == 'COMPLETED'
                          ? 'Selesai'
                          : 'Diarsipkan';
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: MinimalSurface(
                      padding: const EdgeInsets.all(18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  p.name,
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                              StatusPill(
                                label: statusLabel,
                                color: statusColor,
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Mulai: ${p.formattedStartDate ?? p.startDate}${p.workUnit != null ? ' • Unit: ${p.workUnit}' : ''} • ${p.activityCount} aktivitas',
                            style: const TextStyle(
                              fontSize: 11.5,
                              color: ObsidianPalette.textMuted,
                            ),
                          ),
                          if (p.description != null &&
                              p.description!.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            Text(
                              p.description!,
                              style: const TextStyle(
                                fontSize: 12.5,
                                color: ObsidianPalette.textSecondary,
                              ),
                            ),
                          ],
                          if (p.latestActivity != null) ...[
                            const SizedBox(height: 10),
                            BentoWell(
                              padding: const EdgeInsets.all(10),
                              child: Text(
                                'Aktivitas terakhir (${p.latestActivity!.formattedDate ?? p.latestActivity!.date}): ${p.latestActivity!.title}',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: ObsidianPalette.cobalt,
                                ),
                              ),
                            ),
                          ],
                          const SizedBox(height: 12),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              OutlinedButton.icon(
                                onPressed: () => _openProjectDialog(p),
                                icon: const Icon(Icons.edit_outlined, size: 15),
                                label: const Text('Edit'),
                              ),
                              const SizedBox(width: 8),
                              IconButton(
                                onPressed: () => _deleteProject(p),
                                icon: const Icon(
                                  Icons.delete_outline_rounded,
                                  color: ObsidianPalette.rose,
                                  size: 19,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                }),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }
}
