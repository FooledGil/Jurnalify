import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/theme/obsidian_theme.dart';
import '../providers/app_providers.dart';
import 'onboarding_guide.dart';

class NavDestinationSpec {
  const NavDestinationSpec({
    required this.route,
    required this.label,
    required this.shortLabel,
    required this.icon,
    this.tourId,
  });

  final String route;
  final String label;
  final String shortLabel;
  final IconData icon;
  final String? tourId;
}

const List<NavDestinationSpec> kNavDestinations = [
  NavDestinationSpec(
    route: '/dashboard',
    label: 'Dashboard',
    shortLabel: 'Beranda',
    icon: Icons.dashboard_outlined,
    tourId: 'nav-dashboard',
  ),
  NavDestinationSpec(
    route: '/jurnal',
    label: 'Jurnal Harian',
    shortLabel: 'Jurnal',
    icon: Icons.menu_book_outlined,
    tourId: 'nav-jurnal',
  ),
  NavDestinationSpec(
    route: '/kehadiran',
    label: 'Kehadiran',
    shortLabel: 'Absen',
    icon: Icons.fact_check_outlined,
    tourId: 'nav-kehadiran',
  ),
  NavDestinationSpec(
    route: '/catatan-kegiatan',
    label: 'Catatan Form-5',
    shortLabel: 'Form-5',
    icon: Icons.description_outlined,
    tourId: 'nav-catatan',
  ),
  NavDestinationSpec(
    route: '/dokumen',
    label: 'Download DOCX',
    shortLabel: 'DOCX',
    icon: Icons.file_download_outlined,
    tourId: 'nav-dokumen',
  ),
  NavDestinationSpec(
    route: '/profil',
    label: 'Profil PKL',
    shortLabel: 'Profil',
    icon: Icons.badge_outlined,
    tourId: 'nav-profil',
  ),
  NavDestinationSpec(
    route: '/kalender',
    label: 'Kalender PKL',
    shortLabel: 'Kalender',
    icon: Icons.calendar_month_outlined,
  ),
  NavDestinationSpec(
    route: '/riwayat-pekerjaan',
    label: 'Proyek & Template',
    shortLabel: 'Proyek',
    icon: Icons.folder_copy_outlined,
  ),
  NavDestinationSpec(
    route: '/pengaturan',
    label: 'Pengaturan',
    shortLabel: 'Setelan',
    icon: Icons.settings_outlined,
  ),
];

class AppShell extends ConsumerStatefulWidget {
  const AppShell({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<AppShell> createState() => _AppShellState();
}

class _AppShellState extends ConsumerState<AppShell> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  bool _sidebarCollapsed = false;

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(appSessionProvider);
    final location = GoRouterState.of(context).matchedLocation;
    final width = MediaQuery.of(context).size.width;
    final isDesktop = width >= 960;

    return Stack(
      children: [
        Scaffold(
          key: _scaffoldKey,
          backgroundColor: ObsidianPalette.canvas,
          drawer: isDesktop
              ? null
              : Drawer(
                  backgroundColor: ObsidianPalette.canvas,
                  child: SafeArea(
                    child: _buildSidebarContent(
                      location: location,
                      collapsed: false,
                      isDrawer: true,
                    ),
                  ),
                ),
          bottomNavigationBar:
              isDesktop ? null : _buildMobileBottomBar(location),
          body: SafeArea(
            bottom: false,
            child: Row(
              children: [
                if (isDesktop)
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 220),
                    width: _sidebarCollapsed ? 76 : 244,
                    decoration: const BoxDecoration(
                      color: ObsidianPalette.canvas,
                      border: Border(
                        right: BorderSide(color: ObsidianPalette.border),
                      ),
                    ),
                    child: _buildSidebarContent(
                      location: location,
                      collapsed: _sidebarCollapsed,
                      isDrawer: false,
                    ),
                  ),
                Expanded(
                  child: Column(
                    children: [
                      _buildTopBar(context, session, isDesktop),
                      Expanded(child: widget.child),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        OnboardingGuideOverlay(
          open: session.onboardingOpen,
          userName: session.user?.name,
          reducedMotion: session.reducedMotion,
          onClose: () =>
              ref.read(appSessionProvider.notifier).completeOnboarding(),
        ),
      ],
    );
  }

  Widget _buildTopBar(
    BuildContext context,
    AppSessionState session,
    bool isDesktop,
  ) {
    final compact = MediaQuery.of(context).size.width < 600;
    return Container(
      height: 60,
      padding: EdgeInsets.symmetric(horizontal: compact ? 14 : 24),
      decoration: const BoxDecoration(
        color: Color(0xD90C0D0F),
        border: Border(bottom: BorderSide(color: ObsidianPalette.border)),
      ),
      child: Row(
        children: [
          if (!isDesktop) ...[
            InkWell(
              onTap: () => _scaffoldKey.currentState?.openDrawer(),
              borderRadius: BorderRadius.circular(12),
              child: Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: ObsidianPalette.surface,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: ObsidianPalette.borderStrong),
                ),
                child: const Icon(
                  Icons.menu_rounded,
                  size: 20,
                  color: ObsidianPalette.textPrimary,
                ),
              ),
            ),
            const SizedBox(width: 10),
            const Expanded(
              child: Text(
                'Jurnal PKL',
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: ObsidianPalette.textPrimary,
                ),
              ),
            ),
          ] else
            const Spacer(),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              padding: EdgeInsets.symmetric(
                horizontal: compact ? 10 : 14,
                vertical: 8,
              ),
              backgroundColor: ObsidianPalette.surface,
            ),
            onPressed: () =>
                ref.read(appSessionProvider.notifier).openOnboarding(),
            icon: const Icon(
              Icons.help_outline_rounded,
              size: 15,
              color: ObsidianPalette.cobalt,
            ),
            label: Text(
              compact ? 'Panduan' : 'Panduan',
              style: const TextStyle(fontSize: 12),
            ),
          ),
          if (!compact) ...[
            const SizedBox(width: 8),
            OutlinedButton.icon(
              key: TourTargetRegistry.keyFor('download-docx'),
              style: OutlinedButton.styleFrom(
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                backgroundColor: ObsidianPalette.surface,
              ),
              onPressed: () => context.go('/dokumen'),
              icon: const Icon(
                Icons.file_download_outlined,
                size: 15,
                color: ObsidianPalette.emerald,
              ),
              label: const Text(
                'Download DOCX',
                style: TextStyle(fontSize: 12),
              ),
            ),
          ],
          const SizedBox(width: 8),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              padding: EdgeInsets.symmetric(
                horizontal: compact ? 12 : 16,
                vertical: 8,
              ),
            ),
            onPressed: () => context.go('/jurnal'),
            icon: const Icon(Icons.edit_outlined, size: 14),
            label: const Text('Isi Jurnal', style: TextStyle(fontSize: 12)),
          ),
          if (MediaQuery.of(context).size.width >= 760) ...[
            const SizedBox(width: 8),
            InkWell(
              key: TourTargetRegistry.keyFor('header-profil'),
              onTap: () => context.go('/profil'),
              borderRadius: BorderRadius.circular(999),
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                decoration: BoxDecoration(
                  color: ObsidianPalette.surface,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: ObsidianPalette.borderStrong),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.account_circle_outlined,
                      size: 16,
                      color: ObsidianPalette.textSecondary,
                    ),
                    const SizedBox(width: 6),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 130),
                      child: Text(
                        session.user?.name ?? 'Peserta PKL',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildSidebarContent({
    required String location,
    required bool collapsed,
    required bool isDrawer,
  }) {
    final user = ref.watch(appSessionProvider).user;

    return Column(
      children: [
        Container(
          height: 60,
          padding: EdgeInsets.symmetric(horizontal: collapsed ? 12 : 16),
          decoration: const BoxDecoration(
            border: Border(bottom: BorderSide(color: ObsidianPalette.border)),
          ),
          child: Row(
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: ObsidianPalette.surface,
                  borderRadius: BorderRadius.circular(11),
                  border: Border.all(color: ObsidianPalette.borderStrong),
                ),
                child: const Icon(
                  Icons.auto_stories_rounded,
                  size: 17,
                  color: ObsidianPalette.cobalt,
                ),
              ),
              if (!collapsed) ...[
                const SizedBox(width: 10),
                const Expanded(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Jurnal PKL',
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14,
                        ),
                      ),
                      Text(
                        'Smart Export DOCX',
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 10.5,
                          color: ObsidianPalette.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              if (isDrawer)
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close_rounded, size: 19),
                )
              else
                IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: collapsed ? 'Lebarkan menu' : 'Ciutkan menu',
                  onPressed: () =>
                      setState(() => _sidebarCollapsed = !_sidebarCollapsed),
                  icon: Icon(
                    collapsed
                        ? Icons.chevron_right_rounded
                        : Icons.chevron_left_rounded,
                    size: 19,
                    color: ObsidianPalette.textSecondary,
                  ),
                ),
            ],
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 14),
            children: kNavDestinations.map((item) {
              final active = location == item.route ||
                  (item.route != '/dashboard' &&
                      location.startsWith(item.route));
              return Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: InkWell(
                  key: (!isDrawer && item.tourId != null)
                      ? TourTargetRegistry.keyFor(item.tourId!)
                      : null,
                  onTap: () {
                    if (isDrawer) Navigator.of(context).pop();
                    context.go(item.route);
                  },
                  borderRadius: BorderRadius.circular(999),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    padding: EdgeInsets.symmetric(
                      horizontal: collapsed ? 0 : 14,
                      vertical: 10,
                    ),
                    decoration: BoxDecoration(
                      color: active
                          ? ObsidianPalette.primaryWhite
                          : Colors.transparent,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Row(
                      mainAxisAlignment: collapsed
                          ? MainAxisAlignment.center
                          : MainAxisAlignment.start,
                      children: [
                        Icon(
                          item.icon,
                          size: 18,
                          color: active
                              ? ObsidianPalette.primaryInk
                              : ObsidianPalette.textSecondary,
                        ),
                        if (!collapsed) ...[
                          const SizedBox(width: 11),
                          Expanded(
                            child: Text(
                              item.label,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight:
                                    active ? FontWeight.w600 : FontWeight.w500,
                                color: active
                                    ? ObsidianPalette.primaryInk
                                    : ObsidianPalette.textSecondary,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: const BoxDecoration(
            border: Border(top: BorderSide(color: ObsidianPalette.border)),
          ),
          child: Row(
            children: [
              CircleAvatar(
                radius: 16,
                backgroundColor: ObsidianPalette.surface,
                child: Text(
                  (user?.name.isNotEmpty == true
                          ? user!.name.substring(0, 1)
                          : 'P')
                      .toUpperCase(),
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: ObsidianPalette.cobalt,
                  ),
                ),
              ),
              if (!collapsed) ...[
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        user?.name ?? 'Peserta PKL',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      Text(
                        user?.studentProfile?.schoolName ??
                            user?.email ??
                            'Peserta PKL',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 10.5,
                          color: ObsidianPalette.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Keluar',
                  onPressed: () =>
                      ref.read(appSessionProvider.notifier).logout(),
                  icon: const Icon(
                    Icons.logout_rounded,
                    size: 18,
                    color: ObsidianPalette.textSecondary,
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildMobileBottomBar(String location) {
    final primaryTabs = kNavDestinations.take(5).toList();
    int currentIdx = primaryTabs.indexWhere((t) => location.startsWith(t.route));
    if (currentIdx < 0) currentIdx = 0;

    return Container(
      decoration: const BoxDecoration(
        color: ObsidianPalette.surface,
        border: Border(top: BorderSide(color: ObsidianPalette.border)),
      ),
      child: BottomNavigationBar(
        currentIndex: currentIdx,
        type: BottomNavigationBarType.fixed,
        backgroundColor: ObsidianPalette.surface,
        selectedItemColor: ObsidianPalette.primaryWhite,
        unselectedItemColor: ObsidianPalette.textMuted,
        selectedFontSize: 11,
        unselectedFontSize: 10.5,
        onTap: (idx) => context.go(primaryTabs[idx].route),
        items: primaryTabs
            .map(
              (tab) => BottomNavigationBarItem(
                icon: Icon(tab.icon, size: 20),
                label: tab.shortLabel,
              ),
            )
            .toList(),
      ),
    );
  }
}
