import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/date_format_id.dart';
import '../../models/models.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';

class CalendarScreen extends ConsumerStatefulWidget {
  const CalendarScreen({super.key});

  @override
  ConsumerState<CalendarScreen> createState() => _CalendarScreenState();
}

class _CalendarScreenState extends ConsumerState<CalendarScreen> {
  late int _year = parseIsoDateLocal(getLocalIsoDate()).year;
  late int _month = parseIsoDateLocal(getLocalIsoDate()).month;

  bool _loading = true;
  String? _error;
  CalendarMonthResponse? _data;
  EvaluatedDayStatus? _selectedDay;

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
      final res = await ref.read(calendarServiceProvider).getMonth(
            year: _year,
            month: _month,
            studentId: studentId,
          );
      if (!mounted) return;
      setState(() {
        _data = res;
        final todayMatch = res.days.where((d) => d.isToday);
        _selectedDay = todayMatch.isNotEmpty
            ? todayMatch.first
            : (res.days.isNotEmpty ? res.days.first : null);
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

  void _shiftMonth(int delta) {
    final dt = DateTime(_year, _month + delta, 1);
    setState(() {
      _year = dt.year;
      _month = dt.month;
    });
    _load();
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
                        'Kalender PKL',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'Pantau jadwal hari kerja, hari libur, status kehadiran, dan kelengkapan jurnal setiap tanggal.',
                        style: TextStyle(
                          fontSize: 12.5,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.all(10),
                          minimumSize: const Size(38, 38),
                        ),
                        onPressed: () => _shiftMonth(-1),
                        child: const Icon(Icons.chevron_left_rounded, size: 18),
                      ),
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
                      OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.all(10),
                          minimumSize: const Size(38, 38),
                        ),
                        onPressed: () => _shiftMonth(1),
                        child: const Icon(Icons.chevron_right_rounded, size: 18),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 18),

              if (_loading)
                const LoadingStateWidget(message: 'Memuat kalender PKL...')
              else if (_error != null || _data == null)
                ErrorStateWidget(
                  message: _error ?? 'Gagal memuat kalender.',
                  onRetry: _load,
                )
              else ...[
                // 4 Summary Tiles
                LayoutBuilder(
                  builder: (context, c) {
                    final cols = c.maxWidth >= 700 ? 4 : 2;
                    const gap = 10.0;
                    final w = (c.maxWidth - gap * (cols - 1)) / cols;
                    final s = _data!.summary;
                    final tiles = [
                      (
                        'Hari Kerja Aktif',
                        s.totalWorkdays,
                        ObsidianPalette.textPrimary
                      ),
                      (
                        'Jurnal Selesai',
                        s.completedJournals,
                        ObsidianPalette.emerald
                      ),
                      ('Masih Draf', s.draftJournals, ObsidianPalette.amber),
                      (
                        'Belum Diisi',
                        s.missingPastWorkdayJournals,
                        ObsidianPalette.rose
                      ),
                    ];
                    return Wrap(
                      spacing: gap,
                      runSpacing: gap,
                      children: tiles
                          .map(
                            (t) => SizedBox(
                              width: w,
                              child: MinimalSurface(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      t.$1,
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        color: ObsidianPalette.textSecondary,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      '${t.$2}',
                                      style: TextStyle(
                                        fontSize: 22,
                                        fontWeight: FontWeight.w600,
                                        color: t.$3,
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

                // Calendar Grid + Selected Day Panel
                LayoutBuilder(
                  builder: (context, constraints) {
                    final grid = _buildCalendarGrid(_data!);
                    final detail = _buildDayDetailCard();
                    if (constraints.maxWidth >= 920) {
                      return Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(flex: 7, child: grid),
                          const SizedBox(width: 16),
                          Expanded(flex: 4, child: detail),
                        ],
                      );
                    }
                    return Column(
                      children: [grid, const SizedBox(height: 16), detail],
                    );
                  },
                ),
                const SizedBox(height: 24),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCalendarGrid(CalendarMonthResponse cal) {
    final days = cal.days;
    final first = days.isNotEmpty ? days.first : null;
    final leadingBlanks = first != null ? math.max(0, first.isoWeekday - 1) : 0;
    const headers = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

    return MinimalSurface(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          Row(
            children: headers
                .map(
                  (h) => Expanded(
                    child: Text(
                      h,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: ObsidianPalette.textMuted,
                      ),
                    ),
                  ),
                )
                .toList(),
          ),
          const SizedBox(height: 10),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 7,
              mainAxisSpacing: 6,
              crossAxisSpacing: 6,
              childAspectRatio: 0.92,
            ),
            itemCount: leadingBlanks + days.length,
            itemBuilder: (context, idx) {
              if (idx < leadingBlanks) return const SizedBox.shrink();
              final d = days[idx - leadingBlanks];
              final selected = _selectedDay?.date == d.date;
              final dayNum = int.tryParse(d.date.split('-').last) ?? 1;

              Color accent = ObsidianPalette.textMuted;
              IconData icon = Icons.remove_rounded;
              if (d.visualIndicator == 'COMPLETED') {
                accent = ObsidianPalette.emerald;
                icon = Icons.check_circle_outline_rounded;
              } else if (d.visualIndicator == 'DRAFT') {
                accent = ObsidianPalette.amber;
                icon = Icons.edit_note_rounded;
              } else if (d.visualIndicator == 'MISSING') {
                accent = ObsidianPalette.rose;
                icon = Icons.error_outline_rounded;
              }

              final inactive = !d.isWorkday && !d.isToday;

              return InkWell(
                onTap: () => setState(() => _selectedDay = d),
                borderRadius: BorderRadius.circular(12),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: CustomPaint(
                    painter: inactive ? const DiagonalHatchPainter() : null,
                    child: Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: selected
                            ? ObsidianPalette.cobalt.withValues(alpha: 0.18)
                            : (inactive
                                ? ObsidianPalette.hatchBase
                                : ObsidianPalette.well),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: selected
                              ? ObsidianPalette.cobalt
                              : d.isToday
                                  ? ObsidianPalette.cobalt
                                      .withValues(alpha: 0.5)
                                  : ObsidianPalette.border,
                          width: selected ? 1.6 : 1,
                        ),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Align(
                            alignment: Alignment.topLeft,
                            child: Text(
                              '$dayNum',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: d.isToday
                                    ? FontWeight.w700
                                    : FontWeight.w500,
                                color: d.isToday
                                    ? ObsidianPalette.cobalt
                                    : (inactive
                                        ? ObsidianPalette.textMuted
                                        : ObsidianPalette.textPrimary),
                              ),
                            ),
                          ),
                          Align(
                            alignment: Alignment.bottomRight,
                            child: Icon(icon, size: 14, color: accent),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildDayDetailCard() {
    final day = _selectedDay;
    if (day == null) {
      return const MinimalSurface(
        child: Text(
          'Pilih salah satu tanggal pada kalender untuk melihat detail kegiatan.',
          style: TextStyle(fontSize: 13, color: ObsidianPalette.textSecondary),
        ),
      );
    }

    return MinimalSurface(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            day.formattedDate,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 4),
          Text(
            day.holiday != null
                ? '${day.scheduleLabel} (${day.holiday!.name})'
                : day.scheduleLabel,
            style: const TextStyle(
              fontSize: 12,
              color: ObsidianPalette.textSecondary,
            ),
          ),
          const SizedBox(height: 14),
          BentoWell(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Status Kehadiran',
                  style: TextStyle(
                    fontSize: 11,
                    color: ObsidianPalette.textMuted,
                  ),
                ),
                const SizedBox(height: 6),
                AttendanceStatusBadge(status: day.attendanceStatus),
                const SizedBox(height: 14),
                const Text(
                  'Status Jurnal Harian',
                  style: TextStyle(
                    fontSize: 11,
                    color: ObsidianPalette.textMuted,
                  ),
                ),
                const SizedBox(height: 6),
                JournalStatusBadge(status: day.journalStatus),
                if (day.journalTitle != null && day.journalTitle!.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Text(
                    day.journalTitle!,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  Text(
                    '${day.activityCount} aktivitas tercatat',
                    style: const TextStyle(
                      fontSize: 11,
                      color: ObsidianPalette.textSecondary,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 14),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: () => context.go('/jurnal?date=${day.date}'),
              icon: const Icon(Icons.edit_note_rounded, size: 16),
              label: Text(
                day.journalId != null
                    ? 'Buka & Edit Jurnal'
                    : 'Buat Jurnal Tanggal Ini',
              ),
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: () => context.go('/kehadiran'),
              icon: const Icon(Icons.fact_check_outlined, size: 15),
              label: const Text('Kelola Kehadiran'),
            ),
          ),
        ],
      ),
    );
  }
}
