import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/obsidian_theme.dart';
import '../../models/models.dart';
import '../../widgets/obsidian_widgets.dart';
import '../../widgets/onboarding_guide.dart';

class DashboardStatsGrid extends StatelessWidget {
  const DashboardStatsGrid({
    super.key,
    required this.journalsThisMonth,
    required this.pendingJournals,
    required this.attendancePercentage,
    required this.totalActivitiesRecorded,
    required this.reducedMotion,
  });

  final int journalsThisMonth;
  final int pendingJournals;
  final int attendancePercentage;
  final int totalActivitiesRecorded;
  final bool reducedMotion;

  @override
  Widget build(BuildContext context) {
    final cards = [
      _StatCardSpec(
        label: 'Jurnal Bulan Ini',
        sublabel: 'Total hari tercatat',
        value: journalsThisMonth,
        suffix: '',
        accent: ObsidianPalette.cobalt,
        icon: Icons.book_outlined,
      ),
      _StatCardSpec(
        label: 'Belum Diselesaikan',
        sublabel: 'Draf & tertunda',
        value: pendingJournals,
        suffix: '',
        accent: ObsidianPalette.amber,
        icon: Icons.pending_actions_outlined,
      ),
      _StatCardSpec(
        label: 'Kehadiran Bulan Ini',
        sublabel: 'Persentase hari hadir',
        value: attendancePercentage,
        suffix: '%',
        accent: ObsidianPalette.emerald,
        icon: Icons.check_box_outlined,
      ),
      _StatCardSpec(
        label: 'Kegiatan Tercatat',
        sublabel: 'Total aktivitas PKL',
        value: totalActivitiesRecorded,
        suffix: '',
        accent: ObsidianPalette.primaryWhite,
        icon: Icons.list_alt_outlined,
      ),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final cols = constraints.maxWidth >= 980 ? 4 : 2;
        const gap = 12.0;
        final itemWidth = (constraints.maxWidth - gap * (cols - 1)) / cols;
        return Wrap(
          spacing: gap,
          runSpacing: gap,
          children: cards
              .map(
                (card) => SizedBox(
                  width: itemWidth,
                  child: MinimalSurface(
                    padding: const EdgeInsets.all(16),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Container(
                                    width: 6,
                                    height: 6,
                                    decoration: BoxDecoration(
                                      color: card.accent,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  Expanded(
                                    child: Text(
                                      card.label.toUpperCase(),
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w600,
                                        letterSpacing: 0.6,
                                        color: ObsidianPalette.textSecondary,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              TweenAnimationBuilder<double>(
                                tween: Tween(
                                  begin: reducedMotion
                                      ? card.value.toDouble()
                                      : 0,
                                  end: card.value.toDouble(),
                                ),
                                duration: reducedMotion
                                    ? Duration.zero
                                    : const Duration(milliseconds: 500),
                                builder: (_, val, __) => Text(
                                  '${val.round()}${card.suffix}',
                                  style: const TextStyle(
                                    fontSize: 24,
                                    fontWeight: FontWeight.w600,
                                    fontFeatures: [FontFeature.tabularFigures()],
                                    color: Colors.white,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                card.sublabel,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: ObsidianPalette.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          width: 32,
                          height: 32,
                          decoration: BoxDecoration(
                            color: ObsidianPalette.well,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: ObsidianPalette.border),
                          ),
                          child: Icon(card.icon, size: 16, color: card.accent),
                        ),
                      ],
                    ),
                  ),
                ),
              )
              .toList(),
        );
      },
    );
  }
}

class _StatCardSpec {
  const _StatCardSpec({
    required this.label,
    required this.sublabel,
    required this.value,
    required this.suffix,
    required this.accent,
    required this.icon,
  });

  final String label;
  final String sublabel;
  final int value;
  final String suffix;
  final Color accent;
  final IconData icon;
}

class ActivityRhythmChartCard extends StatefulWidget {
  const ActivityRhythmChartCard({
    super.key,
    required this.totalActivities,
    required this.journalsThisMonth,
    required this.attendancePercentage,
    required this.days,
  });

  final int totalActivities;
  final int journalsThisMonth;
  final int attendancePercentage;
  final List<EvaluatedDayStatus> days;

  @override
  State<ActivityRhythmChartCard> createState() =>
      _ActivityRhythmChartCardState();
}

class _ActivityRhythmChartCardState extends State<ActivityRhythmChartCard> {
  String _filterMode = 'all';

  @override
  Widget build(BuildContext context) {
    final workdays = widget.days
        .where((d) => d.isWithinPklPeriod && (d.isWorkday || d.activityCount > 0))
        .toList();
    final source = _filterMode == 'filled'
        ? workdays.where((d) => d.activityCount > 0).toList()
        : workdays;
    final visible = source.length > 12
        ? source.sublist(source.length - 12)
        : source;
    final maxAct = visible.fold<int>(
      2,
      (prev, d) => math.max(prev, d.activityCount),
    );

    return MinimalSurface(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            runSpacing: 10,
            spacing: 12,
            children: [
              const Text(
                'Aktivitas & Ritme Jurnal',
                style: TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w500,
                  color: ObsidianPalette.textSecondary,
                ),
              ),
              Container(
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(
                  color: ObsidianPalette.well,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: ObsidianPalette.borderWell),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _FilterTabButton(
                      label: 'Semua Hari',
                      selected: _filterMode == 'all',
                      onTap: () => setState(() => _filterMode = 'all'),
                    ),
                    _FilterTabButton(
                      label: 'Terisi',
                      selected: _filterMode == 'filled',
                      onTap: () => setState(() => _filterMode = 'filled'),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 10,
            runSpacing: 6,
            children: [
              RichText(
                text: TextSpan(
                  children: [
                    TextSpan(
                      text: '${widget.totalActivities} ',
                      style: const TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.w600,
                        fontFeatures: [FontFeature.tabularFigures()],
                        color: Colors.white,
                      ),
                    ),
                    const TextSpan(
                      text: 'Aktivitas',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w500,
                        color: ObsidianPalette.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              StatusPill(
                label: '${widget.attendancePercentage}% hadir',
                color: ObsidianPalette.emerald,
                icon: Icons.trending_up_rounded,
              ),
              Text(
                '• ${widget.journalsThisMonth} hari jurnal tercatat bulan ini',
                style: const TextStyle(
                  fontSize: 11.5,
                  color: ObsidianPalette.textMuted,
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          if (visible.isEmpty)
            const BentoWell(
              padding: EdgeInsets.symmetric(horizontal: 16, vertical: 44),
              child: Center(
                child: Text(
                  'Mulai isi jurnal PKL pada hari kerja aktif untuk melihat grafik ritme kegiatan harianmu.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 12,
                    color: ObsidianPalette.textMuted,
                  ),
                ),
              ),
            )
          else
            SizedBox(
              height: 164,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: visible.map((day) {
                  final completed = day.journalStatus == 'COMPLETED' ||
                      day.journalStatus == 'APPROVED';
                  final isDraft = day.journalStatus == 'DRAFT' ||
                      day.journalStatus == 'AI_GENERATED' ||
                      day.journalStatus == 'REVIEW_REQUIRED';
                  final ratio = day.activityCount > 0
                      ? math.max(0.30, day.activityCount / maxAct)
                      : (day.isToday ? 0.42 : 0.24);
                  final dateNum =
                      day.date.length >= 10 ? day.date.substring(8, 10) : '--';

                  return Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 3),
                      child: InkWell(
                        onTap: () => context.go('/jurnal?date=${day.date}'),
                        borderRadius: BorderRadius.circular(10),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            Expanded(
                              child: Align(
                                alignment: Alignment.bottomCenter,
                                child: FractionallySizedBox(
                                  heightFactor: ratio,
                                  widthFactor: 1,
                                  child: ClipRRect(
                                    borderRadius: const BorderRadius.vertical(
                                      top: Radius.circular(10),
                                      bottom: Radius.circular(4),
                                    ),
                                    child: Container(
                                      decoration: BoxDecoration(
                                        gradient: completed
                                            ? const LinearGradient(
                                                begin: Alignment.topCenter,
                                                end: Alignment.bottomCenter,
                                                colors: [
                                                  ObsidianPalette.cobalt,
                                                  ObsidianPalette.cobaltDeep,
                                                ],
                                              )
                                            : null,
                                        color: completed
                                            ? null
                                            : ObsidianPalette.hatchBase,
                                        border: Border.all(
                                          color: completed
                                              ? ObsidianPalette.cobalt
                                                  .withValues(alpha: 0.7)
                                              : isDraft
                                                  ? ObsidianPalette.amber
                                                      .withValues(alpha: 0.45)
                                                  : day.isToday
                                                      ? Colors.white24
                                                      : ObsidianPalette.border,
                                        ),
                                      ),
                                      child: CustomPaint(
                                        painter: completed
                                            ? null
                                            : const DiagonalHatchPainter(),
                                        child: Column(
                                          mainAxisAlignment:
                                              MainAxisAlignment.spaceBetween,
                                          children: [
                                            Container(
                                              height: 3,
                                              color: completed
                                                  ? Colors.white70
                                                  : isDraft
                                                      ? ObsidianPalette.amber
                                                      : day.isToday
                                                          ? ObsidianPalette
                                                              .cobalt
                                                          : ObsidianPalette
                                                              .textMuted,
                                            ),
                                            if (day.activityCount > 0)
                                              Padding(
                                                padding: const EdgeInsets.only(
                                                  bottom: 4,
                                                ),
                                                child: Text(
                                                  '${day.activityCount}',
                                                  style: const TextStyle(
                                                    fontSize: 10,
                                                    fontWeight: FontWeight.w700,
                                                    color: Colors.white,
                                                  ),
                                                ),
                                              )
                                            else
                                              const SizedBox.shrink(),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              dateNum,
                              style: TextStyle(
                                fontSize: 10.5,
                                fontFeatures: const [
                                  FontFeature.tabularFigures(),
                                ],
                                fontWeight: day.isToday
                                    ? FontWeight.w700
                                    : FontWeight.w500,
                                color: day.isToday
                                    ? ObsidianPalette.cobalt
                                    : ObsidianPalette.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
            ),
        ],
      ),
    );
  }
}

class _FilterTabButton extends StatelessWidget {
  const _FilterTabButton({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
        decoration: BoxDecoration(
          color: selected ? ObsidianPalette.primaryWhite : Colors.transparent,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color: selected
                ? ObsidianPalette.primaryInk
                : ObsidianPalette.textSecondary,
          ),
        ),
      ),
    );
  }
}

class MiniCalendarAttendanceCard extends StatelessWidget {
  const MiniCalendarAttendanceCard({
    super.key,
    required this.monthLabel,
    required this.todayLocal,
    required this.days,
    required this.attendancePercentage,
    required this.journalsThisMonth,
  });

  final String monthLabel;
  final String todayLocal;
  final List<EvaluatedDayStatus> days;
  final int attendancePercentage;
  final int journalsThisMonth;

  @override
  Widget build(BuildContext context) {
    final first = days.isNotEmpty ? days.first : null;
    final leadingBlanks = first != null ? math.max(0, first.isoWeekday - 1) : 0;
    const headers = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];

    return MinimalSurface(
      key: TourTargetRegistry.keyFor('dash-absen-card'),
      padding: const EdgeInsets.all(18),
      child: Column(
        children: [
          Row(
            children: [
              InkWell(
                onTap: () => context.go('/kalender'),
                borderRadius: BorderRadius.circular(999),
                child: Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(
                    color: ObsidianPalette.graphite,
                    shape: BoxShape.circle,
                    border: Border.all(color: ObsidianPalette.borderStrong),
                  ),
                  child: const Icon(
                    Icons.chevron_left_rounded,
                    size: 16,
                    color: ObsidianPalette.textSecondary,
                  ),
                ),
              ),
              Expanded(
                child: Text(
                  monthLabel,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              InkWell(
                onTap: () => context.go('/kalender'),
                borderRadius: BorderRadius.circular(999),
                child: Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(
                    color: ObsidianPalette.graphite,
                    shape: BoxShape.circle,
                    border: Border.all(color: ObsidianPalette.borderStrong),
                  ),
                  child: const Icon(
                    Icons.chevron_right_rounded,
                    size: 16,
                    color: ObsidianPalette.textSecondary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: headers
                .map(
                  (h) => Expanded(
                    child: Text(
                      h,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w600,
                        color: ObsidianPalette.textMuted,
                      ),
                    ),
                  ),
                )
                .toList(),
          ),
          const SizedBox(height: 6),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 7,
              mainAxisSpacing: 4,
              crossAxisSpacing: 4,
              childAspectRatio: 1.05,
            ),
            itemCount: leadingBlanks + days.length,
            itemBuilder: (context, idx) {
              if (idx < leadingBlanks) return const SizedBox.shrink();
              final d = days[idx - leadingBlanks];
              final dayNum = int.tryParse(d.date.split('-').last) ?? 1;
              final completed = d.journalStatus == 'COMPLETED' ||
                  d.journalStatus == 'APPROVED';
              final isToday = d.date == todayLocal || d.isToday;
              final dimmed = !d.isWithinPklPeriod || (!d.isWorkday && !completed);

              return InkWell(
                onTap: () => context.go('/jurnal?date=${d.date}'),
                borderRadius: BorderRadius.circular(8),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: CustomPaint(
                    painter:
                        dimmed && !isToday ? const DiagonalHatchPainter() : null,
                    child: Container(
                      decoration: BoxDecoration(
                        color: isToday
                            ? ObsidianPalette.cobalt
                            : (dimmed
                                ? ObsidianPalette.hatchBase
                                : const Color(0xFF1A1B1F)),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          Text(
                            '$dayNum',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight:
                                  isToday ? FontWeight.w700 : FontWeight.w500,
                              color: isToday
                                  ? ObsidianPalette.primaryInk
                                  : (dimmed
                                      ? ObsidianPalette.textMuted
                                      : ObsidianPalette.textPrimary),
                            ),
                          ),
                          if (completed && !isToday)
                            Positioned(
                              bottom: 3,
                              child: Container(
                                width: 4,
                                height: 4,
                                decoration: const BoxDecoration(
                                  color: ObsidianPalette.emerald,
                                  shape: BoxShape.circle,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
          const SizedBox(height: 12),
          BentoWell(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            child: Row(
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: ObsidianPalette.graphite,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: ObsidianPalette.borderStrong),
                  ),
                  child: const Icon(
                    Icons.fact_check_outlined,
                    size: 16,
                    color: ObsidianPalette.emerald,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 6,
                        children: [
                          Text(
                            '$attendancePercentage%',
                            style: const TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w600,
                              fontFeatures: [FontFeature.tabularFigures()],
                            ),
                          ),
                          Text(
                            '▲ $journalsThisMonth Selesai',
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: ObsidianPalette.emerald,
                            ),
                          ),
                        ],
                      ),
                      const Text(
                        'Kehadiran PKL bulan ini',
                        style: TextStyle(
                          fontSize: 10.5,
                          color: ObsidianPalette.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
                OutlinedButton(
                  key: TourTargetRegistry.keyFor('dash-absen-link'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                  ),
                  onPressed: () => context.go('/kehadiran'),
                  child: const Text('Absen', style: TextStyle(fontSize: 11)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class StatusDonutCard extends StatelessWidget {
  const StatusDonutCard({
    super.key,
    required this.journalsThisMonth,
    required this.pendingJournals,
    required this.totalActivitiesRecorded,
    required this.profilePercentage,
  });

  final int journalsThisMonth;
  final int pendingJournals;
  final int totalActivitiesRecorded;
  final int profilePercentage;

  @override
  Widget build(BuildContext context) {
    final totalParts = math.max(
      1,
      journalsThisMonth + pendingJournals + (profilePercentage / 25).round(),
    );
    final doneRatio = journalsThisMonth / totalParts;
    final pendingRatio = pendingJournals / totalParts;
    final profileRatio = math.max(0.12, 1 - doneRatio - pendingRatio);

    final legend = [
      (
        label: 'Jurnal Tercatat',
        val: '$journalsThisMonth hari',
        dot: ObsidianPalette.emerald,
      ),
      (
        label: 'Belum Selesai',
        val: '$pendingJournals hari',
        dot: ObsidianPalette.amber,
      ),
      (
        label: 'Total Aktivitas',
        val: '$totalActivitiesRecorded',
        dot: ObsidianPalette.cobalt,
      ),
      (
        label: 'Profil PKL',
        val: '$profilePercentage%',
        dot: ObsidianPalette.textSecondary,
      ),
    ];

    return MinimalSurface(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Ringkasan Status',
                  style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: ObsidianPalette.well,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: ObsidianPalette.borderStrong),
                ),
                child: const Text(
                  'Bulan Ini',
                  style: TextStyle(
                    fontSize: 11,
                    color: ObsidianPalette.textSecondary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              SizedBox(
                width: 106,
                height: 106,
                child: CustomPaint(
                  painter: _ObsidianDonutPainter(
                    doneRatio: doneRatio,
                    pendingRatio: pendingRatio,
                    profileRatio: profileRatio,
                  ),
                  child: Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          '$totalActivitiesRecorded',
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w600,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                        const Text(
                          'Aktivitas',
                          style: TextStyle(
                            fontSize: 10,
                            color: ObsidianPalette.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  children: legend
                      .map(
                        (e) => Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Row(
                            children: [
                              Container(
                                width: 6,
                                height: 6,
                                decoration: BoxDecoration(
                                  color: e.dot,
                                  shape: BoxShape.circle,
                                ),
                              ),
                              const SizedBox(width: 7),
                              Expanded(
                                child: Text(
                                  e.label,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: ObsidianPalette.textSecondary,
                                  ),
                                ),
                              ),
                              Text(
                                e.val,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  fontFeatures: [FontFeature.tabularFigures()],
                                ),
                              ),
                            ],
                          ),
                        ),
                      )
                      .toList(),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          BentoWell(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            child: Text(
              pendingJournals > 0
                  ? 'Terdapat $pendingJournals jurnal berstatus draf atau tertunda yang siap dilengkapi.'
                  : 'Seluruh hari kerja berjalan sudah terisi bersih dan siap ekspor DOCX.',
              style: const TextStyle(
                fontSize: 11,
                height: 1.4,
                color: ObsidianPalette.textSecondary,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ObsidianDonutPainter extends CustomPainter {
  _ObsidianDonutPainter({
    required this.doneRatio,
    required this.pendingRatio,
    required this.profileRatio,
  });

  final double doneRatio;
  final double pendingRatio;
  final double profileRatio;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final radius = (math.min(size.width, size.height) - 14) / 2;
    final rect = Rect.fromCircle(center: center, radius: radius);

    final trackPaint = Paint()
      ..color = const Color(0xFF202229)
      ..strokeWidth = 11
      ..style = PaintingStyle.stroke;
    canvas.drawArc(rect, 0, math.pi * 2, false, trackPaint);

    double startAngle = -math.pi / 2;
    void drawSegment(double ratio, Color color) {
      if (ratio <= 0.01) return;
      final sweep = math.max(0.22, ratio * math.pi * 2);
      final paint = Paint()
        ..color = color
        ..strokeWidth = 11
        ..strokeCap = StrokeCap.round
        ..style = PaintingStyle.stroke;
      canvas.drawArc(rect, startAngle, sweep - 0.14, false, paint);
      startAngle += sweep;
    }

    drawSegment(doneRatio, ObsidianPalette.emerald);
    drawSegment(pendingRatio, ObsidianPalette.amber);
    drawSegment(profileRatio, ObsidianPalette.cobalt);
  }

  @override
  bool shouldRepaint(covariant _ObsidianDonutPainter oldDelegate) =>
      oldDelegate.doneRatio != doneRatio ||
      oldDelegate.pendingRatio != pendingRatio ||
      oldDelegate.profileRatio != profileRatio;
}

class DocumentScoreAndRecentCard extends StatelessWidget {
  const DocumentScoreAndRecentCard({
    super.key,
    required this.profilePercentage,
    required this.isProfileComplete,
    required this.recentItems,
    required this.onDownloadMonthDocx,
    required this.isDownloading,
  });

  final int profilePercentage;
  final bool isProfileComplete;
  final List<RecentActivityCardItem> recentItems;
  final VoidCallback onDownloadMonthDocx;
  final bool isDownloading;

  @override
  Widget build(BuildContext context) {
    return MinimalSurface(
      key: TourTargetRegistry.keyFor('download-docx-card'),
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Kelengkapan & Ekspor',
                  style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
                ),
              ),
              InkWell(
                key: TourTargetRegistry.keyFor('dash-profil-card'),
                onTap: () => context.go('/profil'),
                child: Text(
                  isProfileComplete ? 'Form-1 Lengkap ✓' : 'Lengkapi Form-1',
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: ObsidianPalette.cobalt,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          BentoWell(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            child: Row(
              children: [
                const Text(
                  'Skor Profil',
                  style: TextStyle(
                    fontSize: 11,
                    color: ObsidianPalette.textSecondary,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: ScoreTicksMeter(
                    percentage: profilePercentage,
                    isComplete: isProfileComplete,
                  ),
                ),
                const SizedBox(width: 10),
                Text(
                  '$profilePercentage%',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    fontFeatures: [FontFeature.tabularFigures()],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          if (recentItems.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Text(
                'Belum ada jurnal yang tersimpan.',
                style: TextStyle(
                  fontSize: 11.5,
                  color: ObsidianPalette.textMuted,
                ),
              ),
            )
          else
            ...recentItems.take(3).map((item) {
              final dot = (item.status == 'COMPLETED' ||
                      item.status == 'APPROVED')
                  ? ObsidianPalette.emerald
                  : item.status == 'EMPTY'
                      ? ObsidianPalette.rose
                      : ObsidianPalette.amber;
              return Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: InkWell(
                  onTap: () => context.go('/jurnal?date=${item.date}'),
                  borderRadius: BorderRadius.circular(12),
                  child: BentoWell(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 9,
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 7,
                          height: 7,
                          decoration: BoxDecoration(
                            color: dot,
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                item.title,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              Text(
                                item.formattedDate,
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  color: ObsidianPalette.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const Icon(
                          Icons.north_east_rounded,
                          size: 14,
                          color: ObsidianPalette.textMuted,
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }),
          const SizedBox(height: 6),
          ElevatedButton.icon(
            onPressed: isDownloading ? null : onDownloadMonthDocx,
            icon: isDownloading
                ? const SizedBox(
                    width: 15,
                    height: 15,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: ObsidianPalette.primaryInk,
                    ),
                  )
                : const Icon(Icons.file_download_outlined, size: 16),
            label: Text(
              isDownloading
                  ? 'Membuat DOCX...'
                  : 'Download DOCX Bulan Ini',
            ),
          ),
        ],
      ),
    );
  }
}
