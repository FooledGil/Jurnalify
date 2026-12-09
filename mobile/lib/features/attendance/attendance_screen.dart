import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../core/utils/date_format_id.dart';
import '../../models/models.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';

class _AttOption {
  const _AttOption(this.value, this.label, this.color);

  final String value;
  final String label;
  final Color color;
}

const List<_AttOption> _kAttOptions = [
  _AttOption('PRESENT', 'Hadir', ObsidianPalette.emerald),
  _AttOption('SICK', 'Sakit', ObsidianPalette.amber),
  _AttOption('PERMITTED', 'Izin', ObsidianPalette.cobalt),
  _AttOption('ABSENT', 'Tanpa Keterangan', ObsidianPalette.rose),
];

class AttendanceScreen extends ConsumerStatefulWidget {
  const AttendanceScreen({super.key});

  @override
  ConsumerState<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends ConsumerState<AttendanceScreen> {
  late int _year = parseIsoDateLocal(getLocalIsoDate()).year;
  late int _month = parseIsoDateLocal(getLocalIsoDate()).month;

  String _checkinDate = getLocalIsoDate();
  String _checkinStatus = 'PRESENT';
  final _notesCtrl = TextEditingController();

  bool _loading = true;
  bool _submitting = false;
  String? _error;
  AttendanceSummaryResponse? _summary;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final res = await ref.read(attendanceServiceProvider).getSummary(
            year: _year,
            month: _month,
            studentId: studentId,
          );
      if (!mounted) return;
      setState(() {
        _summary = res;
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

  Future<void> _pickCheckinDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: parseIsoDateLocal(_checkinDate),
      firstDate: DateTime(2024, 1, 1),
      lastDate: DateTime(2030, 12, 31),
    );
    if (picked == null) return;
    setState(() => _checkinDate = formatIsoDateLocal(picked));
  }

  Future<void> _recordAttendance() async {
    setState(() => _submitting = true);
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      await ref.read(attendanceServiceProvider).record(
            date: _checkinDate,
            status: _checkinStatus,
            notes:
                _notesCtrl.text.trim().isEmpty ? null : _notesCtrl.text.trim(),
            studentId: studentId,
          );
      if (!mounted) return;
      _notesCtrl.clear();
      ref.read(dataSyncProvider).invalidateAttendance();
      AppToast.success(
        context,
        'Kehadiran berhasil disimpan untuk rekap & Form-2 DOCX.',
      );
      await _load();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _openEditModal(AttendanceBreakdownDay row) async {
    String selectedStatus =
        _kAttOptions.any((o) => o.value == row.status) ? row.status! : 'PRESENT';
    final noteCtrl = TextEditingController(text: row.notes ?? '');

    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: const Text('Ubah Status Kehadiran'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                row.formattedDate,
                style: const TextStyle(
                  fontSize: 12.5,
                  color: ObsidianPalette.cobalt,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _kAttOptions.map((opt) {
                  final active = selectedStatus == opt.value;
                  return ChoiceChip(
                    label: Text(opt.label),
                    selected: active,
                    selectedColor: opt.color.withValues(alpha: 0.25),
                    labelStyle: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: active ? opt.color : ObsidianPalette.textSecondary,
                    ),
                    onSelected: (_) =>
                        setModalState(() => selectedStatus = opt.value),
                  );
                }).toList(),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: noteCtrl,
                decoration: const InputDecoration(
                  labelText: 'Keterangan (opsional)',
                  isDense: true,
                ),
              ),
            ],
          ),
          actions: [
            OutlinedButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Batal'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('Simpan Perubahan'),
            ),
          ],
        ),
      ),
    );

    final notesText = noteCtrl.text.trim();
    noteCtrl.dispose();
    if (confirm != true || !mounted) return;
    try {
      final svc = ref.read(attendanceServiceProvider);
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final notesVal = notesText.isEmpty ? null : notesText;
      if (row.attendanceId != null) {
        await svc.updateStatus(
          row.attendanceId!,
          status: selectedStatus,
          notes: notesVal,
        );
      } else {
        await svc.record(
          date: row.date,
          status: selectedStatus,
          notes: notesVal,
          studentId: studentId,
        );
      }
      if (!mounted) return;
      ref.read(dataSyncProvider).invalidateAttendance();
      AppToast.success(context, 'Status kehadiran diperbarui.');
      await _load();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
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
                        'Kehadiran PKL',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'Catat dan perbarui status kehadiran harian untuk mengisi Form-2 & Rekap Form-3 DOCX otomatis.',
                        style: TextStyle(
                          fontSize: 12.5,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  Wrap(
                    spacing: 10,
                    children: [
                      DropdownButton<int>(
                        value: _month,
                        dropdownColor: ObsidianPalette.surface,
                        underline: const SizedBox.shrink(),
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
                            _load();
                          }
                        },
                      ),
                      DropdownButton<int>(
                        value: _year,
                        dropdownColor: ObsidianPalette.surface,
                        underline: const SizedBox.shrink(),
                        items: [initYear - 1, initYear, initYear + 1]
                            .map(
                              (y) =>
                                  DropdownMenuItem(value: y, child: Text('$y')),
                            )
                            .toList(),
                        onChanged: (v) {
                          if (v != null) {
                            setState(() => _year = v);
                            _load();
                          }
                        },
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 18),

              if (_loading)
                const LoadingStateWidget(
                  message: 'Memuat rekapitulasi kehadiran...',
                )
              else if (_error != null || _summary == null)
                ErrorStateWidget(
                  message: _error ?? 'Gagal memuat kehadiran.',
                  onRetry: _load,
                )
              else ...[
                // 6 Monthly Recap Tiles
                LayoutBuilder(
                  builder: (context, c) {
                    final cols = c.maxWidth >= 900
                        ? 6
                        : c.maxWidth >= 560
                            ? 3
                            : 2;
                    const gap = 10.0;
                    final w = (c.maxWidth - gap * (cols - 1)) / cols;
                    final s = _summary!;
                    final cards = [
                      ('Hadir', '${s.present}', ObsidianPalette.emerald),
                      ('Sakit', '${s.sick}', ObsidianPalette.amber),
                      ('Izin', '${s.permitted}', ObsidianPalette.cobalt),
                      ('Tanpa Keterangan', '${s.absent}', ObsidianPalette.rose),
                      (
                        'Total Hari Kerja',
                        '${s.totalWorkdays}',
                        ObsidianPalette.textSecondary
                      ),
                      (
                        'Persentase Hadir',
                        '${s.attendancePercentage}%',
                        ObsidianPalette.emerald
                      ),
                    ];
                    return Wrap(
                      spacing: gap,
                      runSpacing: gap,
                      children: cards
                          .map(
                            (k) => SizedBox(
                              width: w,
                              child: MinimalSurface(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      k.$1.toUpperCase(),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w700,
                                        color: k.$3,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      k.$2,
                                      style: const TextStyle(
                                        fontSize: 22,
                                        fontWeight: FontWeight.w600,
                                        fontFeatures: [
                                          FontFeature.tabularFigures(),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          )
                          .toList(),
                    );
                  },
                ),
                const SizedBox(height: 16),

                // 1-Click Check-in Card
                MinimalSurface(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(
                            Icons.fact_check_outlined,
                            color: ObsidianPalette.cobalt,
                            size: 19,
                          ),
                          SizedBox(width: 8),
                          Text(
                            'Catat Kehadiran Harian',
                            style: TextStyle(
                              fontSize: 15.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Pilih status kehadiran lalu simpan. Data otomatis masuk ke rekap Form-3 saat ekspor DOCX.',
                        style: TextStyle(
                          fontSize: 12,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 14),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: _kAttOptions.map((opt) {
                          final active = _checkinStatus == opt.value;
                          return ChoiceChip(
                            label: Text(opt.label),
                            selected: active,
                            selectedColor: opt.color.withValues(alpha: 0.2),
                            backgroundColor: ObsidianPalette.well,
                            side: BorderSide(
                              color: active
                                  ? opt.color
                                  : ObsidianPalette.border,
                            ),
                            labelStyle: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: active
                                  ? opt.color
                                  : ObsidianPalette.textSecondary,
                            ),
                            onSelected: (_) =>
                                setState(() => _checkinStatus = opt.value),
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: 14),
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          SizedBox(
                            width: 210,
                            child: InkWell(
                              onTap: _pickCheckinDate,
                              borderRadius: BorderRadius.circular(12),
                              child: InputDecorator(
                                decoration: const InputDecoration(
                                  labelText: 'Tanggal Kehadiran',
                                  suffixIcon: Icon(
                                    Icons.calendar_today_outlined,
                                    size: 16,
                                  ),
                                  isDense: true,
                                ),
                                child: Text(_checkinDate),
                              ),
                            ),
                          ),
                          SizedBox(
                            width: 300,
                            child: TextField(
                              controller: _notesCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Keterangan (opsional)',
                                hintText: 'Mis. Hadir tepat waktu',
                                isDense: true,
                              ),
                            ),
                          ),
                          ElevatedButton.icon(
                            onPressed: _submitting ? null : _recordAttendance,
                            icon: const Icon(
                              Icons.check_circle_outline_rounded,
                              size: 16,
                            ),
                            label: Text(
                              _submitting
                                  ? 'Menyimpan...'
                                  : 'Simpan Kehadiran',
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),

                // Monthly Calendar Breakdown Strip
                MinimalSurface(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Kalender Kehadiran Bulanan',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Ringkasan status kehadiran berdasarkan jadwal PKL dan hari libur.',
                        style: TextStyle(
                          fontSize: 12,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 14),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: _summary!.dailyBreakdown.map((day) {
                          final dayNum = day.date.split('-').last;
                          return SizedBox(
                            width: 142,
                            child: BentoWell(
                              hatched: !day.isEffectiveWorkday,
                              padding: const EdgeInsets.all(10),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment:
                                        MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        dayNum,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 13,
                                        ),
                                      ),
                                      Text(
                                        day.dayName.length >= 3
                                            ? day.dayName.substring(0, 3)
                                            : day.dayName,
                                        style: const TextStyle(
                                          fontSize: 11,
                                          color: ObsidianPalette.textMuted,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  AttendanceStatusBadge(status: day.status),
                                ],
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),

                // Daily Attendance Table List
                MinimalSurface(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Daftar Kehadiran Harian',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 12),
                      ..._summary!.dailyBreakdown.map(
                        (row) => Container(
                          padding: const EdgeInsets.symmetric(vertical: 11),
                          decoration: const BoxDecoration(
                            border: Border(
                              bottom: BorderSide(color: ObsidianPalette.border),
                            ),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      row.formattedDate,
                                      style: const TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      row.isHoliday
                                          ? 'Libur: ${row.holidayName ?? '-'}'
                                          : row.isEffectiveWorkday
                                              ? (row.notes?.isNotEmpty == true
                                                  ? row.notes!
                                                  : 'Hari Kerja PKL')
                                              : 'Bukan Hari Kerja',
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        color: ObsidianPalette.textSecondary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              AttendanceStatusBadge(status: row.status),
                              if (row.isEffectiveWorkday) ...[
                                const SizedBox(width: 8),
                                OutlinedButton(
                                  style: OutlinedButton.styleFrom(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                      vertical: 6,
                                    ),
                                  ),
                                  onPressed: () => _openEditModal(row),
                                  child: const Text(
                                    'Ubah',
                                    style: TextStyle(fontSize: 11.5),
                                  ),
                                ),
                              ],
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
}
