import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/network/api_client.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/calendar_attendance_service.dart';
import '../services/dashboard_service.dart';
import '../services/journals_projects_service.dart';
import '../services/notes_attachments_documents_service.dart';
import '../services/profile_service.dart';

const String kGuidePrefix = 'jurnal_pkl_guide_done_';
const String kReducedMotionKey = 'jurnal_pkl_reduced_motion';

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient.instance);
final authServiceProvider = Provider<AuthService>((ref) => AuthService());
final profileServiceProvider = Provider<ProfileService>((ref) => ProfileService());
final dashboardServiceProvider =
    Provider<DashboardService>((ref) => DashboardService());
final calendarServiceProvider =
    Provider<CalendarService>((ref) => CalendarService());
final attendanceServiceProvider =
    Provider<AttendanceService>((ref) => AttendanceService());
final journalsServiceProvider =
    Provider<JournalsService>((ref) => JournalsService());
final activitiesServiceProvider =
    Provider<ActivitiesService>((ref) => ActivitiesService());
final projectsServiceProvider =
    Provider<ProjectsService>((ref) => ProjectsService());
final templatesServiceProvider =
    Provider<TemplatesService>((ref) => TemplatesService());
final activityNotesServiceProvider =
    Provider<ActivityNotesService>((ref) => ActivityNotesService());
final attachmentsServiceProvider =
    Provider<AttachmentsService>((ref) => AttachmentsService());
final documentsServiceProvider =
    Provider<DocumentsService>((ref) => DocumentsService());

class AppSessionState {
  const AppSessionState({
    this.isInitialized = false,
    this.isLoading = false,
    this.user,
    this.onboardingOpen = false,
    this.reducedMotion = false,
  });

  final bool isInitialized;
  final bool isLoading;
  final AuthUser? user;
  final bool onboardingOpen;
  final bool reducedMotion;

  bool get isAuthenticated => user != null;
  String? get activeStudentId => user?.studentProfile?.id;

  AppSessionState copyWith({
    bool? isInitialized,
    bool? isLoading,
    AuthUser? user,
    bool clearUser = false,
    bool? onboardingOpen,
    bool? reducedMotion,
  }) {
    return AppSessionState(
      isInitialized: isInitialized ?? this.isInitialized,
      isLoading: isLoading ?? this.isLoading,
      user: clearUser ? null : (user ?? this.user),
      onboardingOpen: onboardingOpen ?? this.onboardingOpen,
      reducedMotion: reducedMotion ?? this.reducedMotion,
    );
  }
}

class AppSessionNotifier extends StateNotifier<AppSessionState> {
  AppSessionNotifier(this._authService) : super(const AppSessionState());

  final AuthService _authService;

  Future<void> bootstrap() async {
    state = state.copyWith(isLoading: true);
    await ApiClient.instance.init();
    ApiClient.instance.onSessionExpired = () {
      state = state.copyWith(
        clearUser: true,
        onboardingOpen: false,
        isInitialized: true,
        isLoading: false,
      );
    };

    final prefs = await SharedPreferences.getInstance();
    final reducedMotion = prefs.getBool(kReducedMotionKey) ?? false;

    if (ApiClient.instance.accessToken != null &&
        ApiClient.instance.accessToken!.isNotEmpty) {
      try {
        final me = await _authService.me();
        final guideDone = prefs.getBool('$kGuidePrefix${me.id}') ?? false;
        state = state.copyWith(
          isInitialized: true,
          isLoading: false,
          user: me,
          onboardingOpen: !guideDone,
          reducedMotion: reducedMotion,
        );
        return;
      } catch (_) {
        await ApiClient.instance.clearSession();
      }
    }

    state = state.copyWith(
      isInitialized: true,
      isLoading: false,
      clearUser: true,
      reducedMotion: reducedMotion,
    );
  }

  Future<AuthUser> login({
    required String identifier,
    required String password,
  }) async {
    final res =
        await _authService.login(identifier: identifier, password: password);
    final prefs = await SharedPreferences.getInstance();
    final guideDone = prefs.getBool('$kGuidePrefix${res.user.id}') ?? false;
    state = state.copyWith(
      user: res.user,
      isInitialized: true,
      isLoading: false,
      onboardingOpen: !guideDone,
    );
    return res.user;
  }

  Future<AuthUser> register(Map<String, dynamic> payload) async {
    final res = await _authService.register(payload);
    final prefs = await SharedPreferences.getInstance();
    final guideDone = prefs.getBool('$kGuidePrefix${res.user.id}') ?? false;
    state = state.copyWith(
      user: res.user,
      isInitialized: true,
      isLoading: false,
      onboardingOpen: !guideDone,
    );
    return res.user;
  }

  Future<void> refreshUser() async {
    try {
      final me = await _authService.me();
      state = state.copyWith(user: me);
    } catch (_) {
      // Keep current cached user if network blip occurs
    }
  }

  Future<void> logout() async {
    await _authService.logout();
    state = state.copyWith(clearUser: true, onboardingOpen: false);
  }

  Future<void> completeOnboarding() async {
    final userId = state.user?.id;
    state = state.copyWith(onboardingOpen: false);
    if (userId != null && userId.isNotEmpty) {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool('$kGuidePrefix$userId', true);
    }
  }

  void openOnboarding() {
    state = state.copyWith(onboardingOpen: true);
  }

  Future<void> setReducedMotion(bool enabled) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(kReducedMotionKey, enabled);
    state = state.copyWith(reducedMotion: enabled);
  }
}

final appSessionProvider =
    StateNotifierProvider<AppSessionNotifier, AppSessionState>((ref) {
  return AppSessionNotifier(ref.read(authServiceProvider));
});

/// Lightweight invalidation counters (TanStack Query-like cross-screen sync).
final dataSyncProvider =
    ChangeNotifierProvider<DataSyncController>((ref) => DataSyncController());

class DataSyncController extends ChangeNotifier {
  int dashboardVersion = 0;
  int journalsVersion = 0;
  int calendarVersion = 0;
  int attendanceVersion = 0;
  int projectsVersion = 0;
  int templatesVersion = 0;
  int notesVersion = 0;
  int documentsVersion = 0;
  int profileVersion = 0;

  void invalidateJournalsAndDashboard() {
    dashboardVersion++;
    journalsVersion++;
    calendarVersion++;
    notifyListeners();
  }

  void invalidateAttendance() {
    attendanceVersion++;
    dashboardVersion++;
    calendarVersion++;
    notifyListeners();
  }

  void invalidateProfile() {
    profileVersion++;
    dashboardVersion++;
    calendarVersion++;
    notifyListeners();
  }

  void invalidateProjects() {
    projectsVersion++;
    notifyListeners();
  }

  void invalidateTemplates() {
    templatesVersion++;
    notifyListeners();
  }

  void invalidateNotes() {
    notesVersion++;
    notifyListeners();
  }

  void invalidateDocuments() {
    documentsVersion++;
    notifyListeners();
  }

  void invalidateCalendar() {
    calendarVersion++;
    dashboardVersion++;
    notifyListeners();
  }
}
