import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../core/utils/date_format_id.dart';
import '../../models/models.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';

class DocumentsScreen extends ConsumerStatefulWidget {
  const DocumentsScreen({
    super.key,
    this.initialType,
    this.initialNoteId,
  });

  final String? initialType;
  final String? initialNoteId;

  @override
  ConsumerState<DocumentsScreen> createState() => _DocumentsScreenState();
}

class _DocumentsScreenState extends ConsumerState<DocumentsScreen> {
  late String _selectedType = widget.initialType?.isNotEmpty == true
      ? widget.initialType!
      : 'COMPLETE_BUNDLE';
  String _filterMode = 'month'; // month | range | pkl_period
  late int _month = parseIsoDateLocal(getLocalIsoDate()).month;
  late int _year = parseIsoDateLocal(getLocalIsoDate()).year;
  late String _startDate = _computeSmartDefaultStart();
  late String _endDate = getLocalIsoDate();
  bool _includeDrafts = true;
  late final String? _activityNoteId = widget.initialNoteId;

  bool _loading = true;
  String? _error;
  List<DocumentTemplateMeta> _templates = const [];
  DocumentPreviewResponse? _preview;
  List<GeneratedDocumentItem> _history = const [];

  bool _generating = false;
  String? _generatingFormat;
  String? _genError;
  GeneratedDocumentItem? _lastDoc;
  String? _downloadingId;

  String _computeSmartDefaultStart() {
    final todayIso = getLocalIsoDate();
    final parts = todayIso.split('-');
    final monthStart = '${parts[0]}-${parts[1]}-01';
    final pklStart = ref.read(appSessionProvider).user?.studentProfile?.pklStartDate;
    if (pklStart != null &&
        pklStart.compareTo(monthStart) > 0 &&
        pklStart.compareTo(todayIso) <= 0) {
      return pklStart;
    }
    return monthStart;
  }

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Map<String, dynamic> _buildFilterPayload() {
    final studentId = ref.read(appSessionProvider).activeStudentId;
    return {
      'type': _selectedType,
      if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      'includeDraftJournals': _includeDrafts,
      if (_selectedType == 'ACTIVITY_NOTE' &&
          _activityNoteId != null &&
          _activityNoteId.isNotEmpty)
        'activityNoteId': _activityNoteId,
      if (_filterMode == 'month') ...{'month': _month, 'year': _year},
      if (_filterMode == 'range') ...{
        'startDate': _startDate,
        'endDate': _endDate,
      },
      if (_filterMode == 'pkl_period') 'usePklPeriod': true,
    };
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final docsSvc = ref.read(documentsServiceProvider);
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final results = await Future.wait([
        docsSvc.getTemplates(),
        docsSvc.preview(_buildFilterPayload()),
        docsSvc.history(studentId: studentId, limit: 15),
      ]);
      if (!mounted) return;
      setState(() {
        _templates = results[0] as List<DocumentTemplateMeta>;
        _preview = results[1] as DocumentPreviewResponse;
        _history = results[2] as List<GeneratedDocumentItem>;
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

  Future<void> _refreshPreviewOnly() async {
    try {
      final prev = await ref
          .read(documentsServiceProvider)
          .preview(_buildFilterPayload());
      if (mounted) setState(() => _preview = prev);
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    }
  }

  Future<void> _generateAndDownload(String format) async {
    setState(() {
      _generating = true;
      _generatingFormat = format;
      _genError = null;
    });
    try {
      final docsSvc = ref.read(documentsServiceProvider);
      final doc = await docsSvc.generate({
        ..._buildFilterPayload(),
        'format': format,
      });
      if (!mounted) return;
      setState(() => _lastDoc = doc);
      AppToast.success(
        context,
        'Dokumen ${doc.format} berhasil dibuat dan mulai diunduh.',
      );
      await _downloadExisting(doc);
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final nextHistory =
          await docsSvc.history(studentId: studentId, limit: 15);
      if (mounted) setState(() => _history = nextHistory);
    } catch (e) {
      if (mounted) {
        final msg = getApiErrorMessage(e);
        setState(() => _genError = msg);
        AppToast.error(context, msg);
      }
    } finally {
      if (mounted) {
        setState(() {
          _generating = false;
          _generatingFormat = null;
        });
      }
    }
  }

  Future<void> _downloadExisting(GeneratedDocumentItem doc) async {
    setState(() => _downloadingId = doc.id);
    try {
      final savedPath =
          await ref.read(documentsServiceProvider).downloadAndSave(doc);
      if (!mounted) return;
      AppToast.info(
        context,
        savedPath != null
            ? 'Dokumen tersimpan: $savedPath'
            : 'Dokumen berhasil diunduh.',
      );
    } catch (e) {
      if (mounted) {
        AppToast.error(
          context,
          getApiErrorMessage(e, 'Gagal mengunduh file dokumen.'),
        );
      }
    } finally {
      if (mounted) setState(() => _downloadingId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final initYear = DateTime.now().year;

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1200),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Download Dokumen Jurnal PKL (DOCX & PDF)',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 3),
              const Text(
                'Hasilkan file Microsoft Word (.docx) resmi siap edit & cetak tanpa perlu merapikan tabel manual.',
                style: TextStyle(
                  fontSize: 12.5,
                  color: ObsidianPalette.textSecondary,
                ),
              ),
              const SizedBox(height: 18),

              if (_loading)
                const LoadingStateWidget(
                  message: 'Memuat template & preview dokumen resmi...',
                )
              else if (_error != null)
                ErrorStateWidget(message: _error!, onRetry: _loadAll)
              else ...[
                // Template Cards
                LayoutBuilder(
                  builder: (context, c) {
                    final cols = c.maxWidth >= 900
                        ? 3
                        : c.maxWidth >= 560
                            ? 2
                            : 1;
                    const gap = 10.0;
                    final w = (c.maxWidth - gap * (cols - 1)) / cols;
                    return Wrap(
                      spacing: gap,
                      runSpacing: gap,
                      children: _templates.map((tpl) {
                        final active = _selectedType == tpl.type;
                        return SizedBox(
                          width: w,
                          child: InkWell(
                            onTap: () {
                              setState(() {
                                _selectedType = tpl.type;
                                _lastDoc = null;
                                _genError = null;
                              });
                              _refreshPreviewOnly();
                            },
                            borderRadius: BorderRadius.circular(20),
                            child: Container(
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: active
                                    ? const Color(0xFF1B1D24)
                                    : ObsidianPalette.surface,
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(
                                  color: active
                                      ? ObsidianPalette.cobalt
                                      : ObsidianPalette.border,
                                  width: active ? 1.5 : 1,
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 9,
                                          vertical: 3,
                                        ),
                                        decoration: BoxDecoration(
                                          color: active
                                              ? ObsidianPalette.primaryWhite
                                              : ObsidianPalette.well,
                                          borderRadius:
                                              BorderRadius.circular(999),
                                          border: Border.all(
                                            color: ObsidianPalette.borderStrong,
                                          ),
                                        ),
                                        child: Text(
                                          tpl.code,
                                          style: TextStyle(
                                            fontSize: 10.5,
                                            fontWeight: FontWeight.w700,
                                            color: active
                                                ? ObsidianPalette.primaryInk
                                                : ObsidianPalette.textPrimary,
                                          ),
                                        ),
                                      ),
                                      const Spacer(),
                                      Icon(
                                        Icons.table_chart_outlined,
                                        size: 16,
                                        color: active
                                            ? ObsidianPalette.cobalt
                                            : ObsidianPalette.textMuted,
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 10),
                                  Text(
                                    tpl.name,
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    tpl.description,
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      color: ObsidianPalette.textSecondary,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        );
                      }).toList(),
                    );
                  },
                ),
                const SizedBox(height: 16),

                // Period Filter & Export Controls
                MinimalSurface(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Filter Periode & Opsi Ekspor',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          SizedBox(
                            width: 220,
                            child: DropdownButtonFormField<String>(
                              initialValue: _filterMode,
                              isDense: true,
                              dropdownColor: ObsidianPalette.surface,
                              decoration: const InputDecoration(
                                labelText: 'Cakupan Data',
                                isDense: true,
                              ),
                              items: const [
                                DropdownMenuItem(
                                  value: 'month',
                                  child: Text('Per Bulan & Tahun'),
                                ),
                                DropdownMenuItem(
                                  value: 'range',
                                  child: Text('Rentang Tanggal Kustom'),
                                ),
                                DropdownMenuItem(
                                  value: 'pkl_period',
                                  child: Text('Seluruh Periode PKL'),
                                ),
                              ],
                              onChanged: (v) {
                                if (v != null) {
                                  setState(() => _filterMode = v);
                                  _refreshPreviewOnly();
                                }
                              },
                            ),
                          ),
                          if (_filterMode == 'month') ...[
                            SizedBox(
                              width: 160,
                              child: DropdownButtonFormField<int>(
                                initialValue: _month,
                                isDense: true,
                                dropdownColor: ObsidianPalette.surface,
                                decoration: const InputDecoration(
                                  labelText: 'Bulan',
                                  isDense: true,
                                ),
                                items: List.generate(12, (i) => i + 1)
                                    .map(
                                      (m) => DropdownMenuItem(
                                        value: m,
                                        child: Text(getMonthNameId(m)),
                                      ),
                                    )
                                    .toList(),
                                onChanged: (v) {
                                  if (v != null) {
                                    setState(() => _month = v);
                                    _refreshPreviewOnly();
                                  }
                                },
                              ),
                            ),
                            SizedBox(
                              width: 120,
                              child: DropdownButtonFormField<int>(
                                initialValue: _year,
                                isDense: true,
                                dropdownColor: ObsidianPalette.surface,
                                decoration: const InputDecoration(
                                  labelText: 'Tahun',
                                  isDense: true,
                                ),
                                items: [initYear - 1, initYear, initYear + 1]
                                    .map(
                                      (y) => DropdownMenuItem(
                                        value: y,
                                        child: Text('$y'),
                                      ),
                                    )
                                    .toList(),
                                onChanged: (v) {
                                  if (v != null) {
                                    setState(() => _year = v);
                                    _refreshPreviewOnly();
                                  }
                                },
                              ),
                            ),
                          ] else if (_filterMode == 'range') ...[
                            SizedBox(
                              width: 160,
                              child: InkWell(
                                onTap: () async {
                                  final picked = await showDatePicker(
                                    context: context,
                                    initialDate: parseIsoDateLocal(_startDate),
                                    firstDate: DateTime(2024, 1, 1),
                                    lastDate: DateTime(2030, 12, 31),
                                  );
                                  if (picked != null) {
                                    setState(
                                      () =>
                                          _startDate = formatIsoDateLocal(picked),
                                    );
                                    _refreshPreviewOnly();
                                  }
                                },
                                child: InputDecorator(
                                  decoration: const InputDecoration(
                                    labelText: 'Tanggal Mulai',
                                    isDense: true,
                                  ),
                                  child: Text(_startDate),
                                ),
                              ),
                            ),
                            SizedBox(
                              width: 160,
                              child: InkWell(
                                onTap: () async {
                                  final picked = await showDatePicker(
                                    context: context,
                                    initialDate: parseIsoDateLocal(_endDate),
                                    firstDate: DateTime(2024, 1, 1),
                                    lastDate: DateTime(2030, 12, 31),
                                  );
                                  if (picked != null) {
                                    setState(
                                      () => _endDate = formatIsoDateLocal(picked),
                                    );
                                    _refreshPreviewOnly();
                                  }
                                },
                                child: InputDecorator(
                                  decoration: const InputDecoration(
                                    labelText: 'Tanggal Akhir',
                                    isDense: true,
                                  ),
                                  child: Text(_endDate),
                                ),
                              ),
                            ),
                          ],
                          FilterChip(
                            label: const Text('Sertakan Jurnal Draf'),
                            selected: _includeDrafts,
                            selectedColor:
                                ObsidianPalette.cobalt.withValues(alpha: 0.2),
                            onSelected: (v) {
                              setState(() => _includeDrafts = v);
                              _refreshPreviewOnly();
                            },
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        children: [
                          ElevatedButton.icon(
                            onPressed: (_generating ||
                                    !(_preview?.canGenerate ?? true))
                                ? null
                                : () => _generateAndDownload('DOCX'),
                            icon: (_generating && _generatingFormat == 'DOCX')
                                ? const SizedBox(
                                    width: 15,
                                    height: 15,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: ObsidianPalette.primaryInk,
                                    ),
                                  )
                                : const Icon(
                                    Icons.file_download_outlined,
                                    size: 16,
                                  ),
                            label: Text(
                              _generating && _generatingFormat == 'DOCX'
                                  ? 'Menyusun DOCX...'
                                  : 'Download DOCX',
                            ),
                          ),
                          OutlinedButton.icon(
                            onPressed: (_generating ||
                                    !(_preview?.canGenerate ?? true))
                                ? null
                                : () => _generateAndDownload('PDF'),
                            icon: (_generating && _generatingFormat == 'PDF')
                                ? const SizedBox(
                                    width: 15,
                                    height: 15,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: ObsidianPalette.cobalt,
                                    ),
                                  )
                                : const Icon(
                                    Icons.picture_as_pdf_outlined,
                                    size: 16,
                                  ),
                            label: Text(
                              _generating && _generatingFormat == 'PDF'
                                  ? 'Mengonversi PDF...'
                                  : 'Buat & Unduh PDF',
                            ),
                          ),
                        ],
                      ),
                      if (_genError != null) ...[
                        const SizedBox(height: 12),
                        Text(
                          _genError!,
                          style: const TextStyle(
                            fontSize: 12,
                            color: ObsidianPalette.rose,
                          ),
                        ),
                      ],
                      if (_lastDoc != null) ...[
                        const SizedBox(height: 12),
                        BentoWell(
                          padding: const EdgeInsets.all(12),
                          child: Row(
                            children: [
                              const Icon(
                                Icons.check_circle_outline_rounded,
                                color: ObsidianPalette.emerald,
                                size: 18,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  'Terbaru: ${_lastDoc!.fileName ?? _lastDoc!.title}',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                              OutlinedButton(
                                onPressed: () => _downloadExisting(_lastDoc!),
                                child: const Text('Unduh Ulang'),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 16),

                // Preview Document Card
                if (_preview != null) _buildPreviewCard(_preview!),

                const SizedBox(height: 16),

                // History Card
                MinimalSurface(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Riwayat Dokumen yang Pernah Dibuat',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 10),
                      if (_history.isEmpty)
                        const Text(
                          'Belum ada riwayat dokumen yang diekspor.',
                          style: TextStyle(
                            fontSize: 12,
                            color: ObsidianPalette.textMuted,
                          ),
                        )
                      else
                        ..._history.map(
                          (h) => Container(
                            padding: const EdgeInsets.symmetric(vertical: 10),
                            decoration: const BoxDecoration(
                              border: Border(
                                bottom: BorderSide(
                                  color: ObsidianPalette.border,
                                ),
                              ),
                            ),
                            child: Row(
                              children: [
                                StatusPill(
                                  label: h.format,
                                  color: h.format == 'PDF'
                                      ? ObsidianPalette.rose
                                      : ObsidianPalette.cobalt,
                                  showDot: false,
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        h.title,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontSize: 13,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                      Text(
                                        h.fileName ?? '-',
                                        style: const TextStyle(
                                          fontSize: 11,
                                          color: ObsidianPalette.textMuted,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                OutlinedButton.icon(
                                  onPressed: _downloadingId == h.id
                                      ? null
                                      : () => _downloadExisting(h),
                                  icon: const Icon(
                                    Icons.download_rounded,
                                    size: 15,
                                  ),
                                  label: Text(
                                    _downloadingId == h.id
                                        ? 'Mengunduh...'
                                        : 'Unduh',
                                    style: const TextStyle(fontSize: 11.5),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPreviewCard(DocumentPreviewResponse p) {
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
                  Text(
                    'PREVIEW DOKUMEN RESMI (${p.template?.code ?? _selectedType})',
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.9,
                      color: ObsidianPalette.cobalt,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    '${p.template?.name ?? ''} — ${p.period.periodLabel}',
                    style: const TextStyle(
                      fontSize: 15.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
              StatusPill(
                label: p.canGenerate ? 'Siap Diekspor' : 'Perlu Dilengkapi',
                color: p.canGenerate
                    ? ObsidianPalette.emerald
                    : ObsidianPalette.rose,
                icon: p.canGenerate
                    ? Icons.check_circle_outline_rounded
                    : Icons.warning_amber_rounded,
              ),
            ],
          ),
          if (p.readinessErrors.isNotEmpty) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: ObsidianPalette.rose.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: ObsidianPalette.rose.withValues(alpha: 0.3),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: p.readinessErrors
                    .map(
                      (e) => Text(
                        '• $e',
                        style: const TextStyle(
                          fontSize: 12,
                          color: Color(0xFFFECDD3),
                        ),
                      ),
                    )
                    .toList(),
              ),
            ),
          ],
          if (p.warnings.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              'Peringatan Profil: ${p.warnings.join(' • ')}',
              style: const TextStyle(
                fontSize: 11.5,
                color: ObsidianPalette.amber,
              ),
            ),
          ],
          const SizedBox(height: 14),
          BentoWell(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Nama Peserta: ${p.identity.fullName}'),
                Text(
                  'NISN / Kelas: ${p.identity.nisn ?? '-'} / ${p.identity.className ?? '-'}',
                ),
                Text('Sekolah: ${p.identity.schoolName ?? '-'}'),
                Text('Dunia Kerja: ${p.identity.companyName ?? '-'}'),
                Text('Instruktur: ${p.identity.instructorName ?? '-'}'),
                Text('Guru Pembimbing: ${p.identity.teacherName ?? '-'}'),
              ],
            ),
          ),
          if (_selectedType == 'ATTENDANCE_RECAP' ||
              _selectedType == 'COMPLETE_BUNDLE') ...[
            const SizedBox(height: 14),
            const Text(
              'FORM-3: REKAPITULASI KEHADIRAN',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: ObsidianPalette.textSecondary,
              ),
            ),
            const SizedBox(height: 8),
            BentoWell(
              child: Column(
                children: [
                  _recapRow('1. Hadir', '${p.attendanceRecap['present'] ?? 0} hari kerja'),
                  _recapRow('2. Sakit', '${p.attendanceRecap['sick'] ?? 0} hari kerja'),
                  _recapRow('3. Izin Tertulis', '${p.attendanceRecap['permitted'] ?? 0} hari kerja'),
                  _recapRow('4. Tanpa Keterangan', '${p.attendanceRecap['absent'] ?? 0} hari kerja'),
                  _recapRow(
                    'JUMLAH HARI KERJA',
                    '${p.attendanceRecap['totalWorkdays'] ?? 0} hari kerja',
                    bold: true,
                  ),
                ],
              ),
            ),
          ],
          if (_selectedType == 'DAILY_JOURNAL' ||
              _selectedType == 'COMPLETE_BUNDLE') ...[
            const SizedBox(height: 14),
            Text(
              'FORM-4: JURNAL KEGIATAN PKL (${p.journalRows.length} baris)',
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: ObsidianPalette.textSecondary,
              ),
            ),
            const SizedBox(height: 2),
            const Text(
              'Kolom Catatan* di DOCX dikosongkan khusus untuk pembimbing dunia kerja.',
              style: TextStyle(
                fontSize: 11,
                color: ObsidianPalette.textMuted,
              ),
            ),
            const SizedBox(height: 8),
            if (p.journalRows.isEmpty)
              const Text(
                'Tidak ada baris jurnal pada rentang filter ini.',
                style: TextStyle(
                  fontSize: 12,
                  color: ObsidianPalette.textMuted,
                ),
              )
            else
              ...p.journalRows.take(10).map(
                    (row) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: BentoWell(
                        padding: const EdgeInsets.all(10),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${row.sequenceNumber}. ${row.formattedDate} — ${row.workUnit}',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: ObsidianPalette.cobalt,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              row.activityNote,
                              style: const TextStyle(fontSize: 12),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
          ],
          if (_selectedType == 'ACTIVITY_NOTE' ||
              _selectedType == 'COMPLETE_BUNDLE') ...[
            const SizedBox(height: 14),
            Text(
              'FORM-5: CATATAN KEGIATAN PKL (${p.activityNotes.length} lembar)',
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: ObsidianPalette.textSecondary,
              ),
            ),
            const SizedBox(height: 8),
            ...p.activityNotes.map(
              (n) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: BentoWell(
                  padding: const EdgeInsets.all(10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${n.activityName} (${n.formattedDate})',
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        n.implementation,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 11.5,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        'Foto Bagian C: ${n.photoCount} • Catatan Instruktur: ${n.instructorNote ?? 'Belum diisi (kosong)'}',
                        style: const TextStyle(
                          fontSize: 11,
                          color: ObsidianPalette.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _recapRow(String label, String val, {bool bold = false}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
              ),
            ),
          ),
          Text(
            val,
            style: TextStyle(
              fontSize: 12,
              fontWeight: bold ? FontWeight.w700 : FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
