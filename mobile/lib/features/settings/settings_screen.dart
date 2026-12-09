import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../core/utils/date_format_id.dart';
import '../../models/models.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';

class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  final _pwFormKey = GlobalKey<FormState>();
  final _curPwCtrl = TextEditingController();
  final _newPwCtrl = TextEditingController();
  final _confPwCtrl = TextEditingController();
  bool _changingPw = false;

  late final _baseUrlCtrl =
      TextEditingController(text: ApiClient.instance.baseUrl);
  bool _testingServer = false;
  ApiHealthCheckResult? _serverCheck;

  String _holDate = getLocalIsoDate();
  final _holNameCtrl = TextEditingController();
  String _holType = 'COMPANY';
  bool _loadingHolidays = true;
  bool _addingHoliday = false;
  List<HolidayItem> _holidays = const [];

  @override
  void initState() {
    super.initState();
    _loadHolidays();
  }

  @override
  void dispose() {
    _curPwCtrl.dispose();
    _newPwCtrl.dispose();
    _confPwCtrl.dispose();
    _baseUrlCtrl.dispose();
    _holNameCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadHolidays() async {
    setState(() => _loadingHolidays = true);
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final list = await ref
          .read(calendarServiceProvider)
          .listHolidays(studentId: studentId);
      if (mounted) {
        setState(() {
          _holidays = list;
          _loadingHolidays = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loadingHolidays = false);
    }
  }

  Future<void> _changePassword() async {
    if (!(_pwFormKey.currentState?.validate() ?? false)) return;
    setState(() => _changingPw = true);
    try {
      await ref.read(authServiceProvider).changePassword(
            currentPassword: _curPwCtrl.text,
            newPassword: _newPwCtrl.text,
          );
      if (!mounted) return;
      _curPwCtrl.clear();
      _newPwCtrl.clear();
      _confPwCtrl.clear();
      AppToast.success(
        context,
        'Password diperbarui. Silakan masuk kembali dengan password baru.',
      );
      await ref.read(appSessionProvider.notifier).logout();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    } finally {
      if (mounted) setState(() => _changingPw = false);
    }
  }

  Future<void> _addHoliday() async {
    if (_holNameCtrl.text.trim().length < 2) {
      AppToast.error(context, 'Masukkan nama hari libur minimal 2 karakter.');
      return;
    }
    setState(() => _addingHoliday = true);
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      await ref.read(calendarServiceProvider).createHoliday(
            date: _holDate,
            name: _holNameCtrl.text.trim(),
            type: _holType,
            isGlobal: false,
            studentId: studentId,
          );
      if (!mounted) return;
      _holNameCtrl.clear();
      ref.read(dataSyncProvider).invalidateCalendar();
      AppToast.success(context, 'Hari libur berhasil ditambahkan.');
      await _loadHolidays();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    } finally {
      if (mounted) setState(() => _addingHoliday = false);
    }
  }

  Future<void> _deleteHoliday(HolidayItem item) async {
    try {
      await ref.read(calendarServiceProvider).deleteHoliday(item.id);
      if (!mounted) return;
      ref.read(dataSyncProvider).invalidateCalendar();
      AppToast.info(context, 'Hari libur dihapus.');
      await _loadHolidays();
    } catch (e) {
      if (mounted) AppToast.error(context, getApiErrorMessage(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(appSessionProvider);

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 960),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Pengaturan Akun & Preferensi',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 3),
              const Text(
                'Kelola akun pengguna, panduan aplikasi, URL backend API, preferensi animasi, serta daftar hari libur PKL.',
                style: TextStyle(
                  fontSize: 12.5,
                  color: ObsidianPalette.textSecondary,
                ),
              ),
              const SizedBox(height: 18),

              // Account & Guide Card
              MinimalSurface(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Informasi Akun & Panduan Pengguna',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 12),
                    BentoWell(
                      child: Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 12,
                        runSpacing: 12,
                        children: [
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                session.user?.name ?? 'Peserta PKL',
                                style: const TextStyle(
                                  fontSize: 14.5,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              Text(
                                session.user?.email ?? '-',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: ObsidianPalette.textSecondary,
                                ),
                              ),
                            ],
                          ),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              OutlinedButton.icon(
                                onPressed: () => ref
                                    .read(appSessionProvider.notifier)
                                    .openOnboarding(),
                                icon: const Icon(
                                  Icons.help_outline_rounded,
                                  size: 16,
                                  color: ObsidianPalette.cobalt,
                                ),
                                label: const Text('Tampilkan Panduan Aplikasi'),
                              ),
                              ElevatedButton.icon(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: ObsidianPalette.rose,
                                  foregroundColor: Colors.white,
                                ),
                                onPressed: () => ref
                                    .read(appSessionProvider.notifier)
                                    .logout(),
                                icon: const Icon(Icons.logout_rounded, size: 16),
                                label: const Text('Keluar'),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    SwitchListTile.adaptive(
                      contentPadding: EdgeInsets.zero,
                      title: const Text(
                        'Kurangi Animasi (Reduced Motion)',
                        style: TextStyle(fontSize: 13.5),
                      ),
                      subtitle: const Text(
                        'Menonaktifkan animasi sorotan panduan & transisi angka dashboard.',
                        style: TextStyle(
                          fontSize: 11.5,
                          color: ObsidianPalette.textSecondary,
                        ),
                      ),
                      value: session.reducedMotion,
                      activeTrackColor: ObsidianPalette.cobalt,
                      onChanged: (v) => ref
                          .read(appSessionProvider.notifier)
                          .setReducedMotion(v),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // Server URL Card
              MinimalSurface(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Koneksi Server Backend API',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Default HP fisik Wi-Fi lokal: $kDefaultAndroidApiBaseUrl. Akhiran /api/v1 otomatis dilengkapi bila belum ditulis.',
                      style: TextStyle(
                        fontSize: 12,
                        color: ObsidianPalette.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _baseUrlCtrl,
                      keyboardType: TextInputType.url,
                      decoration: const InputDecoration(
                        labelText: 'API Base URL',
                        hintText: kDefaultAndroidApiBaseUrl,
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        OutlinedButton.icon(
                          onPressed: _testingServer
                              ? null
                              : () async {
                                  setState(() => _testingServer = true);
                                  final res = await ApiClient.instance
                                      .testConnection(_baseUrlCtrl.text);
                                  if (!mounted) return;
                                  if (res.normalizedUrl.isNotEmpty) {
                                    _baseUrlCtrl.text = res.normalizedUrl;
                                  }
                                  setState(() {
                                    _testingServer = false;
                                    _serverCheck = res;
                                  });
                                },
                          icon: _testingServer
                              ? const SizedBox(
                                  width: 14,
                                  height: 14,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                  ),
                                )
                              : const Icon(
                                  Icons.network_check_rounded,
                                  size: 16,
                                ),
                          label: const Text('Tes Koneksi'),
                        ),
                        ElevatedButton(
                          onPressed: () async {
                            await ApiClient.instance
                                .setBaseUrl(_baseUrlCtrl.text);
                            if (!mounted) return;
                            _baseUrlCtrl.text = ApiClient.instance.baseUrl;
                            AppToast.success(
                              context,
                              'URL server disimpan: ${ApiClient.instance.baseUrl}',
                            );
                          },
                          child: const Text('Terapkan'),
                        ),
                        TextButton(
                          onPressed: () async {
                            final defUrl = getDefaultApiBaseUrl();
                            _baseUrlCtrl.text = defUrl;
                            await ApiClient.instance.setBaseUrl(defUrl);
                            if (!mounted) return;
                            setState(() => _serverCheck = null);
                            AppToast.info(
                              context,
                              'URL server direset ke default: ${ApiClient.instance.baseUrl}',
                            );
                          },
                          child: const Text('Reset Default'),
                        ),
                      ],
                    ),
                    if (_serverCheck != null) ...[
                      const SizedBox(height: 10),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: (_serverCheck!.ok
                                  ? ObsidianPalette.emerald
                                  : ObsidianPalette.rose)
                              .withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                            color: (_serverCheck!.ok
                                    ? ObsidianPalette.emerald
                                    : ObsidianPalette.rose)
                                .withValues(alpha: 0.35),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _serverCheck!.message,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                                color: _serverCheck!.ok
                                    ? ObsidianPalette.emerald
                                    : const Color(0xFFFDA4AF),
                              ),
                            ),
                            if (_serverCheck!.normalizedUrl.isNotEmpty) ...[
                              const SizedBox(height: 2),
                              Text(
                                _serverCheck!.normalizedUrl,
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: ObsidianPalette.textSecondary,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // Custom Holidays Card
              MinimalSurface(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Hari Libur Khusus Dunia Kerja / Sekolah',
                      style: TextStyle(
                        fontSize: 15,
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
                          width: 165,
                          child: InkWell(
                            onTap: () async {
                              final picked = await showDatePicker(
                                context: context,
                                initialDate: parseIsoDateLocal(_holDate),
                                firstDate: DateTime(2024, 1, 1),
                                lastDate: DateTime(2030, 12, 31),
                              );
                              if (picked != null) {
                                setState(
                                  () => _holDate = formatIsoDateLocal(picked),
                                );
                              }
                            },
                            child: InputDecorator(
                              decoration: const InputDecoration(
                                labelText: 'Tanggal',
                                isDense: true,
                              ),
                              child: Text(_holDate),
                            ),
                          ),
                        ),
                        SizedBox(
                          width: 240,
                          child: TextField(
                            controller: _holNameCtrl,
                            decoration: const InputDecoration(
                              labelText: 'Nama Hari Libur',
                              hintText: 'Mis. Cuti Bersama IDUKA',
                              isDense: true,
                            ),
                          ),
                        ),
                        SizedBox(
                          width: 170,
                          child: DropdownButtonFormField<String>(
                            initialValue: _holType,
                            isDense: true,
                            dropdownColor: ObsidianPalette.surface,
                            decoration: const InputDecoration(
                              labelText: 'Jenis Libur',
                              isDense: true,
                            ),
                            items: const [
                              DropdownMenuItem(
                                value: 'COMPANY',
                                child: Text('Dunia Kerja'),
                              ),
                              DropdownMenuItem(
                                value: 'SCHOOL',
                                child: Text('Sekolah'),
                              ),
                              DropdownMenuItem(
                                value: 'NATIONAL',
                                child: Text('Nasional'),
                              ),
                            ],
                            onChanged: (v) {
                              if (v != null) setState(() => _holType = v);
                            },
                          ),
                        ),
                        ElevatedButton.icon(
                          onPressed: _addingHoliday ? null : _addHoliday,
                          icon: const Icon(Icons.event_available_outlined, size: 15),
                          label: const Text('Tambah'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    if (_loadingHolidays)
                      const LoadingStateWidget(compact: true)
                    else if (_holidays.isEmpty)
                      const Text(
                        'Belum ada hari libur khusus tercatat.',
                        style: TextStyle(
                          fontSize: 12,
                          color: ObsidianPalette.textMuted,
                        ),
                      )
                    else
                      ..._holidays.map(
                        (h) => Container(
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          decoration: const BoxDecoration(
                            border: Border(
                              bottom: BorderSide(color: ObsidianPalette.border),
                            ),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Text(
                                  '${h.formattedDate ?? h.date} — ${h.name} (${h.type})',
                                  style: const TextStyle(fontSize: 12.5),
                                ),
                              ),
                              if (!h.isGlobal)
                                IconButton(
                                  visualDensity: VisualDensity.compact,
                                  onPressed: () => _deleteHoliday(h),
                                  icon: const Icon(
                                    Icons.delete_outline_rounded,
                                    color: ObsidianPalette.rose,
                                    size: 17,
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // Change Password Card
              MinimalSurface(
                padding: const EdgeInsets.all(18),
                child: Form(
                  key: _pwFormKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(
                            Icons.key_outlined,
                            size: 18,
                            color: ObsidianPalette.cobalt,
                          ),
                          SizedBox(width: 8),
                          Text(
                            'Ubah Password Akun',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _curPwCtrl,
                        obscureText: true,
                        decoration: const InputDecoration(
                          labelText: 'Password Saat Ini',
                        ),
                        validator: (v) => (v == null || v.isEmpty)
                            ? 'Masukkan password saat ini'
                            : null,
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: TextFormField(
                              controller: _newPwCtrl,
                              obscureText: true,
                              decoration: const InputDecoration(
                                labelText: 'Password Baru (min. 8 karakter)',
                              ),
                              validator: (v) => (v == null || v.length < 8)
                                  ? 'Minimal 8 karakter'
                                  : null,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: TextFormField(
                              controller: _confPwCtrl,
                              obscureText: true,
                              decoration: const InputDecoration(
                                labelText: 'Konfirmasi Password Baru',
                              ),
                              validator: (v) => v != _newPwCtrl.text
                                  ? 'Konfirmasi tidak cocok'
                                  : null,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      ElevatedButton(
                        onPressed: _changingPw ? null : _changePassword,
                        child: Text(
                          _changingPw ? 'Memperbarui...' : 'Perbarui Password',
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }
}
