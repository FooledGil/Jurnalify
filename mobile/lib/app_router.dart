import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'core/theme/obsidian_theme.dart';
import 'features/auth/login_screen.dart';
import 'features/auth/register_screen.dart';
import 'features/attendance/attendance_screen.dart';
import 'features/calendar/calendar_screen.dart';
import 'features/dashboard/dashboard_screen.dart';
import 'features/documents/documents_screen.dart';
import 'features/journal/daily_journal_screen.dart';
import 'features/notes/activity_notes_screen.dart';
import 'features/profile/profile_screen.dart';
import 'features/projects/work_history_screen.dart';
import 'features/settings/settings_screen.dart';
import 'providers/app_providers.dart';
import 'widgets/app_shell.dart';
import 'widgets/obsidian_widgets.dart';

class _RouterRefreshNotifier extends ChangeNotifier {
  _RouterRefreshNotifier(Ref ref) {
    ref.listen<AppSessionState>(appSessionProvider, (_, __) {
      notifyListeners();
    });
  }
}

final appRouterProvider = Provider<GoRouter>((ref) {
  final refreshListenable = _RouterRefreshNotifier(ref);

  return GoRouter(
    initialLocation: '/dashboard',
    refreshListenable: refreshListenable,
    redirect: (context, state) {
      final session = ref.read(appSessionProvider);
      if (!session.isInitialized) return '/splash';

      final loc = state.matchedLocation;
      final isAuthRoute =
          loc == '/login' || loc == '/register' || loc == '/splash';

      if (!session.isAuthenticated) {
        return (loc == '/login' || loc == '/register') ? null : '/login';
      }

      if (isAuthRoute) {
        return '/dashboard';
      }
      return null;
    },
    routes: [
      GoRoute(
        path: '/splash',
        builder: (_, __) => const Scaffold(
          backgroundColor: ObsidianPalette.canvas,
          body: LoadingStateWidget(message: 'Memeriksa sesi masuk...'),
        ),
      ),
      GoRoute(
        path: '/login',
        builder: (_, __) => const LoginScreen(),
      ),
      GoRoute(
        path: '/register',
        builder: (_, __) => const RegisterScreen(),
      ),
      ShellRoute(
        builder: (_, __, child) => AppShell(child: child),
        routes: [
          GoRoute(
            path: '/dashboard',
            builder: (_, __) => const DashboardScreen(),
          ),
          GoRoute(
            path: '/jurnal',
            builder: (_, state) => DailyJournalScreen(
              initialDate: state.uri.queryParameters['date'],
              initialTab: state.uri.queryParameters['tab'],
            ),
          ),
          GoRoute(
            path: '/kalender',
            builder: (_, __) => const CalendarScreen(),
          ),
          GoRoute(
            path: '/kehadiran',
            builder: (_, __) => const AttendanceScreen(),
          ),
          GoRoute(
            path: '/catatan-kegiatan',
            builder: (_, __) => const ActivityNotesScreen(),
          ),
          GoRoute(
            path: '/riwayat-pekerjaan',
            builder: (_, __) => const WorkHistoryScreen(),
          ),
          GoRoute(
            path: '/dokumen',
            builder: (_, state) => DocumentsScreen(
              initialType: state.uri.queryParameters['type'],
              initialNoteId: state.uri.queryParameters['noteId'],
            ),
          ),
          GoRoute(
            path: '/profil',
            builder: (_, __) => const ProfileScreen(),
          ),
          GoRoute(
            path: '/pengaturan',
            builder: (_, __) => const SettingsScreen(),
          ),
        ],
      ),
    ],
  );
});
