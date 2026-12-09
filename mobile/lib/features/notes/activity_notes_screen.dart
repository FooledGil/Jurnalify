import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../core/utils/date_format_id.dart';
import '../../models/models.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';

class ActivityNotesScreen extends ConsumerStatefulWidget {
  const ActivityNotesScreen({super.key});

  @override
  ConsumerState<ActivityNotesScreen> createState() =>
      _ActivityNotesScreenState();
}

class _ActivityNotesScreenState extends ConsumerState<ActivityNotesScreen> {
  bool _loading = true;
  String? _error;
  List<ActivityNoteItem> _notes = const [];

  String _mode = 'list'; // list | form
  ActivityNoteItem? _editing;

  // Editor controllers & state
  List<ActivityItem> _recordedActivities = const [];
  String _date = getLocalIsoDate();
  List<String> _selectedActivityIds = [];
  final _nameCtrl = TextEditingController();
  final _agendaCtrl = TextEditingController();
  final _implCtrl = TextEditingController();
  final _processCtrl = TextEditingController();
  final _resultCtrl = TextEditingController();
  List<AttachmentItem> _attachments = [];
  bool _showPreview = false;
  bool _uploading = false;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _agendaCtrl.dispose();
    _implCtrl.dispose();
    _processCtrl.dispose();
    _resultCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final results = await Future.wait([
        ref.read(activityNotesServiceProvider).list(studentId),
        ref
            .read(activitiesServiceProvider)
            .list(studentId: studentId, limit: 40),
      ]);
      if (!mounted) return;
      setState(() {
        _notes = results[0] as List<ActivityNoteItem>;
        _recordedActivities = (results[1] as PaginatedList<ActivityItem>).items;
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

  void _openCreate() {
    setState(() {
      _editing = null;
      _mode = 'form';
      _date = getLocalIsoDate();
      _selectedActivityIds = [];
      _nameCtrl.clear();
      _agendaCtrl.clear();
      _implCtrl.clear();
      _processCtrl.clear();
      _resultCtrl.clear();
      _attachments = [];
      _showPreview = false;
    });
  }

  void _openEdit(ActivityNoteItem note) {
    setState(() {
      _editing = note;
      _mode = 'form';
      _date = note.date;
      _selectedActivityIds = note.linkedActivities.map((a) => a.id).toList();
      _nameCtrl.text = note.activityName;
      _agendaCtrl.text = note.agenda;
      _implCtrl.text = note.implementation;
      _processCtrl.text = note.workProcess;
      _resultCtrl.text = note.workResult ?? '';
      _attachments = List<AttachmentItem>.from(note.attachments);
      _showPreview = false;
    });
  }

  void _toggleActivityLink(ActivityItem act) {
    setState(() {
      if (_selectedActivityIds.contains(act.id)) {
        _selectedActivityIds.remove(act.id);
      } else {
        _selectedActivityIds.add(act.id);
      }

      if (_editing == null && _selectedActivityIds.isNotEmpty) {
        final chosen = _recordedActivities
            .where((a) => _selectedActivityIds.contains(a.id))
            .toList();
        _date = chosen.first.date;
        _nameCtrl.text =
            chosen.map((e) => e.title).where((e) => e.isNotEmpty).join(' & ');
        final agendaLines = chosen.expand((c) {
          if (c.agenda.isNotEmpty) return c.agenda;
          return [c.title.isNotEmpty ? c.title : c.rawNote];
        }).toList();
        _agendaCtrl.text = [
          for (int i = 0; i < agendaLines.length; i++)
            '${i + 1}. ${agendaLines[i]}',
        ].join('\n');
        _implCtrl.text = chosen
            .map((c) => c.implementation ?? c.structuredNote ?? c.rawNote)
            .join('\n\n');
        _processCtrl.text = [
          for (int i = 0; i < chosen.length; i++)
            'Tahap ${i + 1}: ${chosen[i].structuredNote ?? chosen[i].rawNote}',
        ].join('\n');
        final results = chosen
            .map((c) => c.workResult)
            .whereType<String>()
            .where((e) => e.isNotEmpty)
            .toList();
        if (results.isNotEmpty) _resultCtrl.text = results.join('; ');
        final linkedAtts = chosen.expand((c) => c.attachments).toList();
        if (linkedAtts.isNotEmpty) {
          final merged = <String, AttachmentItem>{
            for (final a in _attachments) a.id: a,
            for (final a in linkedAtts) a.id: a,
          };
          _attachments = merged.values.toList();
        }
      }
    });
  }

  Future<void> _pickPhoto() async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
      maxWidth: 1600,
    );
    if (picked == null || !mounted) return;
    setState(() => _uploading = true);
    try {
      final bytes = await picked.readAsBytes();
      final uploaded = await ref.read(attachmentsServiceProvider).uploadBytes(
            bytes: bytes,
            fileName: picked.name,
            activityNoteId: _editing?.id,
          );
      if (!mounted) return;
      setState(() => _attachments.add(uploaded));
      AppToast.success(context, 'Foto Form-5 Bagian C berhasil diunggah.');
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _saveNote() async {
    if (_nameCtrl.text.trim().isEmpty || _implCtrl.text.trim().isEmpty) {
      AppToast.error(
        context,
        'Nama kegiatan dan pelaksanaan kegiatan wajib diisi.',
      );
      return;
    }
    setState(() => _saving = true);
    try {
      final svc = ref.read(activityNotesServiceProvider);
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final payload = {
        'date': _date,
        'activityIds': _selectedActivityIds,
        'activityName': _nameCtrl.text.trim(),
        'agenda': _agendaCtrl.text.trim().isEmpty
            ? '1. ${_nameCtrl.text.trim()}'
            : _agendaCtrl.text.trim(),
        'implementation': _implCtrl.text.trim(),
        'workProcess': _processCtrl.text.trim().isEmpty
            ? _implCtrl.text.trim()
            : _processCtrl.text.trim(),
        'workResult':
            _resultCtrl.text.trim().isEmpty ? null : _resultCtrl.text.trim(),
        'attachmentIds': _attachments.map((e) => e.id).toList(),
      };
      if (_editing != null) {
        await svc.update(_editing!.id, payload);
      } else {
        await svc.create(payload, studentId);
      }
      if (!mounted) return;
      AppToast.success(
        context,
        _editing != null
            ? 'Catatan kegiatan diperbarui.'
            : 'Catatan kegiatan Form-5 berhasil disimpan.',
      );
      setState(() {
        _mode = 'list';
        _editing = null;
      });
      ref.read(dataSyncProvider).invalidateNotes();
      await _load();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _deleteNote(ActivityNoteItem note) async {
    final ok = await showObsidianConfirmDialog(
      context,
      title: 'Hapus Catatan Kegiatan',
      message: 'Yakin ingin menghapus catatan "${note.activityName}"?',
      confirmLabel: 'Hapus',
      destructive: true,
    );
    if (!ok || !mounted) return;
    try {
      await ref.read(activityNotesServiceProvider).remove(note.id);
      if (!mounted) return;
      AppToast.success(context, 'Catatan kegiatan dihapus.');
      ref.read(dataSyncProvider).invalidateNotes();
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
                        'Catatan Kegiatan PKL (Form-5)',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'Susun uraian terperinci beserta foto Bagian C langsung dari aktivitas harian yang tercatat.',
                        style: TextStyle(
                          fontSize: 12.5,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  if (_mode == 'list')
                    ElevatedButton.icon(
                      onPressed: _openCreate,
                      icon: const Icon(Icons.add_rounded, size: 17),
                      label: const Text('Buat Catatan Kegiatan'),
                    )
                  else
                    OutlinedButton.icon(
                      onPressed: () => setState(() {
                        _mode = 'list';
                        _editing = null;
                      }),
                      icon: const Icon(Icons.arrow_back_rounded, size: 16),
                      label: const Text('Kembali ke Daftar'),
                    ),
                ],
              ),
              const SizedBox(height: 18),

              if (_loading)
                const LoadingStateWidget(message: 'Memuat catatan kegiatan...')
              else if (_error != null)
                ErrorStateWidget(message: _error!, onRetry: _load)
              else if (_mode == 'form')
                _buildEditorForm()
              else
                _buildNotesList(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNotesList() {
    if (_notes.isEmpty) {
      return EmptyStateWidget(
        icon: Icons.description_outlined,
        title: 'Belum Ada Catatan Kegiatan (Form-5)',
        description:
            'Buat catatan kegiatan terperinci dengan memilih aktivitas harian agar tidak perlu mengetik ulang.',
        action: ElevatedButton.icon(
          onPressed: _openCreate,
          icon: const Icon(Icons.add_rounded, size: 16),
          label: const Text('Buat Catatan Pertama'),
        ),
      );
    }

    return Column(
      children: _notes
          .map(
            (n) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: MinimalSurface(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                n.formattedDate ?? formatIndonesianDate(n.date),
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: ObsidianPalette.cobalt,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                n.activityName,
                                style: const TextStyle(
                                  fontSize: 15.5,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                        StatusPill(
                          label: '${n.attachments.length} foto Bagian C',
                          color: ObsidianPalette.emerald,
                          showDot: false,
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      n.implementation,
                      maxLines: 3,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: ObsidianPalette.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        OutlinedButton.icon(
                          onPressed: () => _openEdit(n),
                          icon: const Icon(Icons.edit_outlined, size: 15),
                          label: const Text('Edit'),
                        ),
                        OutlinedButton.icon(
                          onPressed: () => context.go(
                            '/dokumen?type=ACTIVITY_NOTE&noteId=${n.id}',
                          ),
                          icon: const Icon(
                            Icons.file_download_outlined,
                            size: 15,
                            color: ObsidianPalette.emerald,
                          ),
                          label: const Text('Ekspor DOCX/PDF'),
                        ),
                        IconButton(
                          onPressed: () => _deleteNote(n),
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
            ),
          )
          .toList(),
    );
  }

  Widget _buildEditorForm() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MinimalSurface(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                '1. Pilih Aktivitas Harian yang Dihubungkan (Isi Otomatis)',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 4),
              const Text(
                'Ketuk satu atau beberapa aktivitas harian di bawah untuk mengisi Form-5 tanpa menulis ulang.',
                style: TextStyle(
                  fontSize: 11.5,
                  color: ObsidianPalette.textSecondary,
                ),
              ),
              const SizedBox(height: 12),
              if (_recordedActivities.isEmpty)
                const Text(
                  'Belum ada aktivitas harian tercatat. Kamu tetap dapat mengisi manual di bawah.',
                  style: TextStyle(
                    fontSize: 12,
                    color: ObsidianPalette.textMuted,
                  ),
                )
              else
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: _recordedActivities.take(20).map((act) {
                    final selected = _selectedActivityIds.contains(act.id);
                    return FilterChip(
                      selected: selected,
                      selectedColor:
                          ObsidianPalette.cobalt.withValues(alpha: 0.22),
                      checkmarkColor: ObsidianPalette.cobalt,
                      label: Text('${act.title} (${act.date})'),
                      labelStyle: TextStyle(
                        fontSize: 11.5,
                        color: selected
                            ? ObsidianPalette.cobalt
                            : ObsidianPalette.textSecondary,
                      ),
                      onSelected: (_) => _toggleActivityLink(act),
                    );
                  }).toList(),
                ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        MinimalSurface(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InkWell(
                onTap: () async {
                  final picked = await showDatePicker(
                    context: context,
                    initialDate: parseIsoDateLocal(_date),
                    firstDate: DateTime(2024, 1, 1),
                    lastDate: DateTime(2030, 12, 31),
                  );
                  if (picked != null) {
                    setState(() => _date = formatIsoDateLocal(picked));
                  }
                },
                child: InputDecorator(
                  decoration: const InputDecoration(
                    labelText: 'Tanggal Kegiatan',
                    suffixIcon: Icon(Icons.calendar_today_outlined, size: 16),
                    isDense: true,
                  ),
                  child: Text(formatIndonesianDate(_date)),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _nameCtrl,
                decoration: const InputDecoration(
                  labelText: 'A. Nama Kegiatan / Pekerjaan *',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _agendaCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'B. Agenda Kegiatan',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _implCtrl,
                maxLines: 4,
                decoration: const InputDecoration(
                  labelText: 'C. Pelaksanaan Kegiatan *',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _processCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'Uraian Proses Kerja',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _resultCtrl,
                decoration: const InputDecoration(
                  labelText: 'Hasil Pekerjaan (opsional)',
                ),
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Foto Dokumentasi (Dimasukkan ke Kotak C. Pelaksanaan Kegiatan pada DOCX)',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  OutlinedButton.icon(
                    onPressed: _uploading ? null : _pickPhoto,
                    icon: const Icon(
                      Icons.add_photo_alternate_outlined,
                      size: 16,
                    ),
                    label: Text(_uploading ? 'Mengunggah...' : 'Tambah Foto'),
                  ),
                ],
              ),
              if (_attachments.isNotEmpty) ...[
                const SizedBox(height: 10),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: _attachments
                      .map(
                        (att) => Stack(
                          children: [
                            ObsidianAttachmentThumb(
                              attachmentId: att.id,
                              fileUrl: att.fileUrl,
                            ),
                            Positioned(
                              top: 4,
                              right: 4,
                              child: InkWell(
                                onTap: () => setState(
                                  () => _attachments.removeWhere(
                                    (element) => element.id == att.id,
                                  ),
                                ),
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
              const SizedBox(height: 14),
              const BentoWell(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'D. Catatan Instruktur (Dikosongkan Otomatis)',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: ObsidianPalette.amber,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'Bagian ini sengaja dibiarkan kosong saat ekspor agar dapat ditulisi dan diparaf langsung oleh pembimbing / instruktur IDUKA.',
                      style: TextStyle(
                        fontSize: 11.5,
                        color: ObsidianPalette.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  OutlinedButton.icon(
                    onPressed: () =>
                        setState(() => _showPreview = !_showPreview),
                    icon: const Icon(Icons.visibility_outlined, size: 16),
                    label: Text(
                      _showPreview
                          ? 'Tutup Preview Form-5'
                          : 'Lihat Preview Form-5',
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: _saving ? null : _saveNote,
                    icon: const Icon(Icons.save_outlined, size: 16),
                    label: Text(
                      _saving ? 'Menyimpan...' : 'Simpan Catatan Kegiatan',
                    ),
                  ),
                ],
              ),
              if (_showPreview) ...[
                const SizedBox(height: 14),
                BentoWell(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'PREVIEW FORM-5 CATATAN KEGIATAN PKL',
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: ObsidianPalette.cobalt,
                        ),
                      ),
                      const Divider(height: 18),
                      Text(
                        'A. Nama Kegiatan: ${_nameCtrl.text}',
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'B. Agenda Kegiatan:\n${_agendaCtrl.text}',
                        style: const TextStyle(
                          fontSize: 12,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'C. Pelaksanaan Kegiatan:\n${_implCtrl.text}\n(${_attachments.length} foto disematkan di kotak C)',
                        style: const TextStyle(
                          fontSize: 12,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'D. Catatan Instruktur: (Kosong — siap diparaf pembimbing)',
                        style: TextStyle(
                          fontSize: 11.5,
                          fontStyle: FontStyle.italic,
                          color: ObsidianPalette.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 24),
      ],
    );
  }
}
