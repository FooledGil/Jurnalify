import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jurnal_pkl_smart/core/network/api_client.dart';
import 'package:jurnal_pkl_smart/core/theme/obsidian_theme.dart';
import 'package:jurnal_pkl_smart/core/utils/date_format_id.dart';
import 'package:jurnal_pkl_smart/features/auth/register_screen.dart';
import 'package:jurnal_pkl_smart/features/dashboard/dashboard_charts.dart';
import 'package:jurnal_pkl_smart/features/dashboard/quick_journal_entry.dart';
import 'package:jurnal_pkl_smart/models/models.dart';
import 'package:jurnal_pkl_smart/widgets/app_shell.dart';
import 'package:jurnal_pkl_smart/widgets/onboarding_guide.dart';

void main() {
  group('Indonesian Date & Time Formatting (Non-UTC Drift)', () {
    test('formats YYYY-MM-DD in Indonesian weekday & month format', () {
      expect(
        formatIndonesianDate('2026-12-07'),
        equals('Senin, 7 Desember 2026'),
      );
      expect(
        formatIndonesianDate('2026-12-07', includeWeekday: false),
        equals('7 Desember 2026'),
      );
    });

    test('shifts calendar ISO dates accurately across month boundaries', () {
      expect(shiftIsoDate('2026-12-01', -1), equals('2026-11-30'));
      expect(shiftIsoDate('2026-12-31', 1), equals('2027-01-01'));
    });

    test('formats timestamp into 24-hour HH:mm clock', () {
      final dt = DateTime(2026, 12, 7, 15, 7);
      expect(formatTime24(dt.toIso8601String()), equals('15:07'));
    });
  });

  group('ApiClient Token Cookie Extraction & Error Parsing', () {
    test('extracts jurnal_pkl_refresh token from set-cookie headers', () {
      final headers = Headers.fromMap({
        'set-cookie': [
          'other=1; Path=/',
          'jurnal_pkl_refresh=abc123secretToken; Path=/api/v1/auth; HttpOnly; Secure; SameSite=Lax',
        ],
      });
      expect(
        extractRefreshCookieFromHeaders(headers),
        equals('abc123secretToken'),
      );
    });

    test('extracts structured backend API error message', () {
      final err = DioException(
        requestOptions: RequestOptions(path: '/auth/login'),
        response: Response(
          requestOptions: RequestOptions(path: '/auth/login'),
          statusCode: 400,
          data: {
            'success': false,
            'error': {
              'code': 'VALIDATION_ERROR',
              'message': 'Tanggal kegiatan tidak valid',
              'details': [],
            },
          },
        ),
      );
      expect(
        getApiErrorMessage(err),
        equals('Tanggal kegiatan tidak valid'),
      );
    });

    test('normalizes API base URLs with scheme and /api/v1 suffix', () {
      expect(
        normalizeApiBaseUrl('192.168.17.86:3000'),
        equals('http://192.168.17.86:3000/api/v1'),
      );
      expect(
        normalizeApiBaseUrl('http://192.168.17.86:3000/'),
        equals('http://192.168.17.86:3000/api/v1'),
      );
      expect(
        normalizeApiBaseUrl('https://example.trycloudflare.com'),
        equals('https://example.trycloudflare.com/api/v1'),
      );
      expect(
        normalizeApiBaseUrl('example.trycloudflare.com'),
        equals('https://example.trycloudflare.com/api/v1'),
      );
      expect(
        normalizeApiBaseUrl('https://api.sekolah.sch.id/api'),
        equals('https://api.sekolah.sch.id/api/v1'),
      );
      expect(
        normalizeApiBaseUrl('http://192.168.17.86:3000/api/v1/'),
        equals('http://192.168.17.86:3000/api/v1'),
      );
      expect(
        kDefaultAndroidApiBaseUrl,
        equals('http://192.168.17.86:3000/api/v1'),
      );
    });
  });

  group('4-Step Form-1 Registration Wizard & Custom PKL Start Date', () {
    testWidgets('validates steps and allows custom workday preset selection',
        (tester) async {
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            theme: buildObsidianTheme(),
            home: const RegisterScreen(),
          ),
        ),
      );

      expect(find.text('Langkah 1: Akun & Biodata Peserta'), findsOneWidget);

      // Step 1 validation prevents advancing empty form
      await tester.ensureVisible(find.text('Lanjut'));
      await tester.tap(find.text('Lanjut'));
      await tester.pumpAndSettle();
      expect(find.text('Nama lengkap minimal 2 karakter'), findsOneWidget);

      // Fill required Step 1 fields
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Nama Lengkap *'),
        'Bima Pratama',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Email *'),
        'bima@smk.sch.id',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Password (min. 8 karakter) *'),
        'Password123',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Konfirmasi Password *'),
        'Password123',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'NISN / Identitas Peserta *'),
        '0098765432',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Nomor HP Peserta *'),
        '081234567890',
      );

      await tester.ensureVisible(find.text('Lanjut'));
      await tester.tap(find.text('Lanjut'));
      await tester.pumpAndSettle();
      expect(
        find.text('Langkah 2: Identitas Sekolah & Orang Tua / Wali'),
        findsOneWidget,
      );

      // Fill Step 2
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Nama Sekolah (SMK) *'),
        'SMKN 1 Teknologi',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Kelas *'),
        'XII RPL 2',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Konsentrasi Keahlian *'),
        'Rekayasa Perangkat Lunak',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Alamat Sekolah *'),
        'Jl. Pendidikan No. 12',
      );
      await tester.ensureVisible(find.text('Lanjut'));
      await tester.tap(find.text('Lanjut'));
      await tester.pumpAndSettle();
      expect(
        find.text('Langkah 3: Identitas Dunia Kerja (IDUKA) & Pembimbing'),
        findsOneWidget,
      );

      // Fill Step 3
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Nama Dunia Kerja / Perusahaan *'),
        'PT Inovasi Digital Nusantara',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Bidang Usaha / Jenis Kegiatan *'),
        'Pengembangan Perangkat Lunak',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Alamat Dunia Kerja *'),
        'Jl. Sudirman Kav. 8',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Telepon Dunia Kerja *'),
        '0228765432',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Kota Tempat PKL *'),
        'Bandung',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Nama Instruktur Dunia Kerja *'),
        'Dian Kusuma',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Nama Guru Pembimbing PKL *'),
        'Rina Kartika',
      );
      await tester.ensureVisible(find.text('Lanjut'));
      await tester.tap(find.text('Lanjut'));
      await tester.pumpAndSettle();

      // Step 4: Custom PKL start date & preset workdays
      expect(
        find.text('Langkah 4: Hari Pertama Hadir & Jadwal Kerja PKL'),
        findsOneWidget,
      );
      expect(find.byKey(const Key('pick-pkl-start-date')), findsOneWidget);
      await tester.ensureVisible(find.text('Senin–Sabtu'));
      await tester.tap(find.text('Senin–Sabtu'));
      await tester.pump();
      await tester.ensureVisible(find.text('Selesai & Masuk'));
      expect(find.text('Selesai & Masuk'), findsOneWidget);
    });
  });

  group('Obsidian Bento Dashboard & Onboarding Spotlight', () {
    testWidgets('QuickJournalEntry renders zero AI generation controls',
        (tester) async {
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            theme: buildObsidianTheme(),
            home: const Scaffold(
              body: SingleChildScrollView(
                child: QuickJournalEntryCard(
                  todayLocal: '2026-12-09',
                  formattedToday: 'Rabu, 9 Desember 2026',
                  scheduleLabel: 'Hari Kerja PKL',
                  isWorkday: true,
                ),
              ),
            ),
          ),
        ),
      );

      expect(find.text('Catatan Cepat Jurnal Hari Ini'), findsOneWidget);
      expect(find.text('Simpan Draf'), findsOneWidget);
      expect(find.text('Simpan & Selesaikan Jurnal'), findsOneWidget);
      expect(find.textContaining('Generate'), findsNothing);
      expect(find.textContaining('Draf AI'), findsNothing);

      // Form-4 preview toggles cleanly without AI
      await tester.tap(find.text('Lihat Panel Form-4'));
      await tester.pumpAndSettle();
      expect(
        find.text('Ringkasan Isian Form-4 (Siap Cetak DOCX)'),
        findsOneWidget,
      );
    });

    testWidgets('OnboardingGuideOverlay navigates all 6 steps cleanly',
        (tester) async {
      var closed = false;
      await tester.pumpWidget(
        MaterialApp(
          theme: buildObsidianTheme(),
          home: Scaffold(
            body: Stack(
              children: [
                Center(
                  child: Container(
                    key: TourTargetRegistry.keyFor('dash-header'),
                    width: 300,
                    height: 80,
                    color: Colors.black,
                  ),
                ),
                OnboardingGuideOverlay(
                  open: true,
                  userName: 'Bima',
                  reducedMotion: true,
                  onClose: () => closed = true,
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('PANDUAN 1/6'), findsOneWidget);
      expect(
        find.text('Status Jadwal Kerja & Pengingat Jurnal Harian'),
        findsOneWidget,
      );

      // Step through to final 6th step
      for (int i = 0; i < 5; i++) {
        await tester.tap(find.text('Lanjut'));
        await tester.pumpAndSettle();
      }
      expect(find.text('PANDUAN 6/6'), findsOneWidget);
      expect(find.text('Selesai & Mulai'), findsOneWidget);

      await tester.tap(find.text('Selesai & Mulai'));
      await tester.pump();
      expect(closed, isTrue);
    });

    testWidgets('Bento DocumentScoreAndRecentCard triggers month DOCX download',
        (tester) async {
      var downloaded = false;
      await tester.pumpWidget(
        MaterialApp(
          theme: buildObsidianTheme(),
          home: Scaffold(
            body: DocumentScoreAndRecentCard(
              profilePercentage: 100,
              isProfileComplete: true,
              recentItems: const [
                RecentActivityCardItem(
                  id: 'j1',
                  date: '2026-12-08',
                  formattedDate: 'Selasa, 8 Desember 2026',
                  dayName: 'Selasa',
                  title: 'Implementasi Form-4 Export',
                  summary: 'Selesai membuat modul',
                  status: 'COMPLETED',
                ),
              ],
              onDownloadMonthDocx: () => downloaded = true,
              isDownloading: false,
            ),
          ),
        ),
      );

      expect(find.text('Form-1 Lengkap ✓'), findsOneWidget);
      expect(find.text('100%'), findsOneWidget);
      await tester.tap(find.text('Download DOCX Bulan Ini'));
      expect(downloaded, isTrue);
    });

    test('Student-only navigation contains all 9 student routes with zero supervisor UI',
        () {
      expect(kNavDestinations.length, equals(9));
      final labels = kNavDestinations.map((e) => e.label.toLowerCase()).toList();
      expect(labels, contains('dashboard'));
      expect(labels, contains('jurnal harian'));
      expect(labels, contains('kehadiran'));
      expect(labels, contains('catatan form-5'));
      expect(labels, contains('download docx'));
      expect(labels, contains('profil pkl'));
      expect(labels, contains('kalender pkl'));
      expect(labels, contains('proyek & template'));
      expect(labels, contains('pengaturan'));
      expect(labels.any((l) => l.contains('admin') || l.contains('pengawasan')),
          isFalse);
    });

    testWidgets('ActivityRhythmChartCard toggles Semua Hari and Terisi filters',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: ActivityRhythmChartCard(
                totalActivities: 3,
                journalsThisMonth: 1,
                attendancePercentage: 100,
                days: [
                  EvaluatedDayStatus(
                    date: '2026-12-08',
                    formattedDate: 'Selasa, 8 Desember 2026',
                    dayName: 'Selasa',
                    isoWeekday: 2,
                    isToday: false,
                    isPast: true,
                    isFuture: false,
                    isWithinPklPeriod: true,
                    isHoliday: false,
                    isWorkday: true,
                    scheduleLabel: 'Hari Kerja PKL',
                    journalStatus: 'COMPLETED',
                    activityCount: 3,
                    visualIndicator: 'COMPLETED',
                  ),
                  EvaluatedDayStatus(
                    date: '2026-12-09',
                    formattedDate: 'Rabu, 9 Desember 2026',
                    dayName: 'Rabu',
                    isoWeekday: 3,
                    isToday: true,
                    isPast: false,
                    isFuture: false,
                    isWithinPklPeriod: true,
                    isHoliday: false,
                    isWorkday: true,
                    scheduleLabel: 'Hari Kerja PKL',
                    journalStatus: 'EMPTY',
                    activityCount: 0,
                    visualIndicator: 'DRAFT',
                  ),
                ],
              ),
            ),
          ),
        ),
      );

      expect(find.text('Aktivitas & Ritme Jurnal'), findsOneWidget);
      expect(find.text('08'), findsOneWidget);
      expect(find.text('09'), findsOneWidget);

      await tester.tap(find.text('Terisi'));
      await tester.pump();
      expect(find.text('08'), findsOneWidget);
      expect(find.text('09'), findsNothing);
    });
  });
}
