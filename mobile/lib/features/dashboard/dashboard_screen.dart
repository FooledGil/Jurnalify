import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../models/models.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';
import '../../widgets/onboarding_guide.dart';
import 'dashboard_charts.dart';
import 'quick_journal_entry.dart';

class DashboardScreen extends ConsumerStatefulWidget {
  const DashboardScreen({super.key});

  @override
  ConsumerState<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends ConsumerState<DashboardScreen> {
  bool _loading = true;
  String? _error;
  DashboardSummaryResponse? _summary;
  CalendarMonthResponse? _calendar;
  List<RecentActivityCardItem> _recent = const [];
  bool _downloadingDocx = false;
  int _lastSyncedVersion = -1;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    if (_summary == null) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final dashSvc = ref.read(dashboardServiceProvider);
      final calSvc = ref.read(calendarServiceProvider);

      final results = await Future.wait([
        dashSvc.getSummary(studentId),
        dashSvc.getRecentActivities(studentId: studentId, limit: 5),
      ]);
      final sum = results[0] as DashboardSummaryResponse;
      final rec = results[1] as List<RecentActivityCardItem>;

      CalendarMonthResponse? cal;
      final parts = sum.todayLocal.split('-');
      if (parts.length == 3) {
        final y = int.tryParse(parts[0]);
        final m = int.tryParse(parts[1]);
        if (y != null && m != null) {
          cal = await calSvc.getMonth(year: y, month: m, studentId: studentId);
        }
      }

      if (!mounted) return;
      setState(() {
        _summary = sum;
        _recent = rec;
        _calendar = cal;
        _loading = false;
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = getApiErrorMessage(e);
        _loading = false;
      });
    }
  }

  Future<void> _downloadMonthDocx(String todayLocal) async {
    final parts = todayLocal.split('-');
    if (parts.length != 3) return;
    final y = int.tryParse(parts[0]);
    final m = int.tryParse(parts[1]);
    if (y == null || m == null) return;

    setState(() => _downloadingDocx = true);
    try {
      final docsSvc = ref.read(documentsServiceProvider);
      final doc = await docsSvc.generate({
        'type': 'COMPLETE_BUNDLE',
        'format': 'DOCX',
        'year': y,
        'month': m,
        'includeDraftJournals': true,
      });
      await docsSvc.downloadAndSave(doc);
      if (!mounted) return;
      AppToast.success(
        context,
        'File ${doc.fileName ?? 'DOCX'} berhasil dibuat dan diunduh.',
      );
    } catch (e) {
      if (mounted) {
        AppToast.error(
          context,
          getApiErrorMessage(
            e,
            'Gagal membuat file DOCX. Pastikan profil & jurnal terisi.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _downloadingDocx = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(appSessionProvider);
    final sync = ref.watch(dataSyncProvider);
    if (_lastSyncedVersion != -1 &&
        sync.dashboardVersion != _lastSyncedVersion) {
      _lastSyncedVersion = sync.dashboardVersion;
      WidgetsBinding.instance.addPostFrameCallback((_) => _loadData());
    } else {
      _lastSyncedVersion = sync.dashboardVersion;
    }

    if (_loading) {
      return const LoadingStateWidget(message: 'Memuat dashboard PKL...');
    }
    if (_error != null || _summary == null) {
      return SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: ErrorStateWidget(
          message: _error ?? 'Terjadi kesalahan saat memuat dashboard.',
          onRetry: _loadData,
        ),
      );
    }

    final summary = _summary!;
    final days = _calendar?.days ?? const <EvaluatedDayStatus>[];
    final monthLabel = _calendar != null
        ? '${_calendar!.monthName} ${_calendar!.year}'
        : 'Bulan Ini';

    return RefreshIndicator(
      color: ObsidianPalette.cobalt,
      backgroundColor: ObsidianPalette.surface,
      onRefresh: _loadData,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1320),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // 1. Editorial Header
                Container(
                  key: TourTargetRegistry.keyFor('dash-header'),
                  padding: const EdgeInsets.only(bottom: 16),
                  decoration: const BoxDecoration(
                    border: Border(
                      bottom: BorderSide(color: ObsidianPalette.border),
                    ),
                  ),
                  child: LayoutBuilder(
                    builder: (context, constraints) {
                      final wide = constraints.maxWidth >= 740;
                      final left = Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            summary.formattedToday.toUpperCase(),
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1.1,
                              color: ObsidianPalette.cobalt,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${summary.greeting}, ${session.user?.name ?? summary.studentName}',
                            style: const TextStyle(
                              fontSize: 25,
                              fontWeight: FontWeight.w600,
                              letterSpacing: -0.5,
                            ),
                          ),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              StatusPill(
                                label: summary.scheduleLabel,
                                color: summary.isWorkday
                                    ? ObsidianPalette.emerald
                                    : summary.isHoliday
                                        ? ObsidianPalette.amber
                                        : ObsidianPalette.textSecondary,
                                icon: Icons.calendar_today_outlined,
                              ),
                              if (summary.isWorkday)
                                StatusPill(
                                  label:
                                      'Jam Kerja: ${summary.startTime} – ${summary.endTime}',
                                  color: ObsidianPalette.textPrimary,
                                  showDot: false,
                                ),
                            ],
                          ),
                        ],
                      );

                      final right = Column(
                        crossAxisAlignment: wide
                            ? CrossAxisAlignment.end
                            : CrossAxisAlignment.start,
                        children: [
                          if (summary.pendingCount > 0)
                            InkWell(
                              onTap: () => context.go('/jurnal'),
                              borderRadius: BorderRadius.circular(999),
                              child: StatusPill(
                                label:
                                    '${summary.pendingCount} jurnal perlu diselesaikan →',
                                color: ObsidianPalette.amber,
                                icon: Icons.notifications_active_outlined,
                              ),
                            )
                          else
                            const StatusPill(
                              label: 'Semua jurnal hari kerja telah lengkap',
                              color: ObsidianPalette.emerald,
                              icon: Icons.check_circle_outline_rounded,
                            ),
                          if (!summary.profileCompleteness.isComplete) ...[
                            const SizedBox(height: 8),
                            InkWell(
                              onTap: () => context.go('/profil'),
                              child: Text(
                                'Profil PKL ${summary.profileCompleteness.percentage}% lengkap — Lengkapi untuk ekspor',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: ObsidianPalette.cobalt,
                                ),
                              ),
                            ),
                          ],
                        ],
                      );

                      if (wide) {
                        return Row(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Expanded(child: left),
                            const SizedBox(width: 16),
                            right,
                          ],
                        );
                      }
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          left,
                          const SizedBox(height: 12),
                          right,
                        ],
                      );
                    },
                  ),
                ),

                // 2. Missing past workdays banner
                if (summary.missingWorkdayCount > 0) ...[
                  const SizedBox(height: 16),
                  MinimalSurface(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 12,
                    ),
                    borderRadius: 18,
                    borderColor: ObsidianPalette.rose.withValues(alpha: 0.35),
                    backgroundColor:
                        ObsidianPalette.rose.withValues(alpha: 0.1),
                    child: Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 12,
                      runSpacing: 10,
                      children: [
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.warning_amber_rounded,
                              size: 18,
                              color: ObsidianPalette.rose,
                            ),
                            const SizedBox(width: 10),
                            ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 740),
                              child: Text(
                                'Terdapat ${summary.missingWorkdayCount} hari kerja bulan ini yang belum memiliki jurnal: ${summary.missingDates.take(3).map((d) => d.formattedDate).join(', ')}${summary.missingDates.length > 3 ? '...' : ''}.',
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  color: Color(0xFFFECDD3),
                                ),
                              ),
                            ),
                          ],
                        ),
                        if (summary.missingDates.isNotEmpty)
                          ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: ObsidianPalette.rose,
                              foregroundColor: Colors.white,
                            ),
                            onPressed: () => context.go(
                              '/jurnal?date=${summary.missingDates.first.date}',
                            ),
                            child: const Text('Lengkapi Sekarang'),
                          ),
                      ],
                    ),
                  ),
                ],

                // 3. 4 Stat KPI Tiles
                const SizedBox(height: 16),
                DashboardStatsGrid(
                  journalsThisMonth: summary.journalsThisMonth,
                  pendingJournals: summary.pendingJournals,
                  attendancePercentage: summary.attendancePercentage,
                  totalActivitiesRecorded: summary.totalActivitiesRecorded,
                  reducedMotion: session.reducedMotion,
                ),

                // 4. Bento Row 1: Hatched Bar Chart + Mini Calendar Attendance
                const SizedBox(height: 16),
                LayoutBuilder(
                  builder: (context, constraints) {
                    final chart = ActivityRhythmChartCard(
                      totalActivities: summary.totalActivitiesRecorded,
                      journalsThisMonth: summary.journalsThisMonth,
                      attendancePercentage: summary.attendancePercentage,
                      days: days,
                    );
                    final miniCal = MiniCalendarAttendanceCard(
                      monthLabel: monthLabel,
                      todayLocal: summary.todayLocal,
                      days: days,
                      attendancePercentage: summary.attendancePercentage,
                      journalsThisMonth: summary.journalsThisMonth,
                    );
                    if (constraints.maxWidth >= 980) {
                      return Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(flex: 8, child: chart),
                          const SizedBox(width: 16),
                          Expanded(flex: 4, child: miniCal),
                        ],
                      );
                    }
                    return Column(
                      children: [chart, const SizedBox(height: 16), miniCal],
                    );
                  },
                ),

                // 5. Bento Row 2: Quick Journal Entry + Donut & Doc Score
                const SizedBox(height: 16),
                LayoutBuilder(
                  builder: (context, constraints) {
                    final quickEntry = Container(
                      key: TourTargetRegistry.keyFor('quick-journal'),
                      child: QuickJournalEntryCard(
                        todayLocal: summary.todayLocal,
                        formattedToday: summary.formattedToday,
                        scheduleLabel: summary.scheduleLabel,
                        isWorkday: summary.isWorkday,
                        existingTodayJournal: summary.todayJournal,
                      ),
                    );
                    final rightCol = Column(
                      children: [
                        StatusDonutCard(
                          journalsThisMonth: summary.journalsThisMonth,
                          pendingJournals: summary.pendingJournals,
                          totalActivitiesRecorded:
                              summary.totalActivitiesRecorded,
                          profilePercentage:
                              summary.profileCompleteness.percentage,
                        ),
                        const SizedBox(height: 16),
                        DocumentScoreAndRecentCard(
                          profilePercentage:
                              summary.profileCompleteness.percentage,
                          isProfileComplete:
                              summary.profileCompleteness.isComplete,
                          recentItems: _recent,
                          onDownloadMonthDocx: () =>
                              _downloadMonthDocx(summary.todayLocal),
                          isDownloading: _downloadingDocx,
                        ),
                      ],
                    );
                    if (constraints.maxWidth >= 980) {
                      return Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(flex: 8, child: quickEntry),
                          const SizedBox(width: 16),
                          Expanded(flex: 4, child: rightCol),
                        ],
                      );
                    }
                    return Column(
                      children: [
                        quickEntry,
                        const SizedBox(height: 16),
                        rightCol,
                      ],
                    );
                  },
                ),

                // 6. Full Recent Journal Activity List
                const SizedBox(height: 16),
                MinimalSurface(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Aktivitas & Jurnal Terakhir',
                                  style: TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                SizedBox(height: 2),
                                Text(
                                  'Klik baris untuk meninjau atau melanjutkan penyusunan uraian.',
                                  style: TextStyle(
                                    fontSize: 12,
                                    color: ObsidianPalette.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          OutlinedButton.icon(
                            onPressed: () =>
                                context.go('/jurnal?tab=riwayat'),
                            icon: const Icon(
                              Icons.arrow_forward_rounded,
                              size: 15,
                            ),
                            label: const Text(
                              'Semua Riwayat',
                              style: TextStyle(fontSize: 12),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      if (_recent.isEmpty)
                        const BentoWell(
                          padding: EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 28,
                          ),
                          child: Center(
                            child: Text(
                              'Belum ada jurnal yang tercatat. Gunakan form di atas untuk mencatat pekerjaan hari ini.',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 12.5,
                                color: ObsidianPalette.textMuted,
                              ),
                            ),
                          ),
                        )
                      else
                        ..._recent.map(
                          (item) => Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: InkWell(
                              onTap: () =>
                                  context.go('/jurnal?date=${item.date}'),
                              borderRadius: BorderRadius.circular(16),
                              child: BentoWell(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Wrap(
                                            crossAxisAlignment:
                                                WrapCrossAlignment.center,
                                            spacing: 8,
                                            runSpacing: 4,
                                            children: [
                                              Text(
                                                item.formattedDate,
                                                style: const TextStyle(
                                                  fontSize: 11.5,
                                                  fontWeight: FontWeight.w600,
                                                  color: ObsidianPalette.cobalt,
                                                ),
                                              ),
                                              JournalStatusBadge(
                                                status: item.status,
                                              ),
                                            ],
                                          ),
                                        ),
                                        const Icon(
                                          Icons.chevron_right_rounded,
                                          size: 18,
                                          color: ObsidianPalette.textMuted,
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      item.title,
                                      style: const TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    if (item.summary.isNotEmpty) ...[
                                      const SizedBox(height: 3),
                                      Text(
                                        item.summary,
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
                  ),
                ),
                const SizedBox(height: 24),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
