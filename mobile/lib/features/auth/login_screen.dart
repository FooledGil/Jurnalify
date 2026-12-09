import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifierCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _obscurePassword = true;
  bool _submitting = false;
  String? _serverError;

  @override
  void dispose() {
    _identifierCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _serverError = null;
    });
    try {
      final user = await ref.read(appSessionProvider.notifier).login(
            identifier: _identifierCtrl.text,
            password: _passwordCtrl.text,
          );
      if (!mounted) return;
      AppToast.success(context, 'Selamat datang kembali, ${user.name}');
      context.go('/dashboard');
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _serverError = getApiErrorMessage(
          e,
          'Gagal masuk. Periksa email dan password Anda.',
        );
      });
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _openServerUrlDialog() async {
    final ctrl = TextEditingController(text: ApiClient.instance.baseUrl);
    var testing = false;
    ApiHealthCheckResult? testResult;
    try {
      final saved = await showDialog<String>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setDialogState) => AlertDialog(
            title: const Text('Alamat Backend API'),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Default HP fisik Wi-Fi lokal: $kDefaultAndroidApiBaseUrl. Akhiran /api/v1 dilengkapi otomatis bila belum ditulis.',
                    style: TextStyle(
                      fontSize: 12,
                      color: ObsidianPalette.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: ctrl,
                    keyboardType: TextInputType.url,
                    decoration: const InputDecoration(
                      labelText: 'Alamat Backend API',
                      hintText: kDefaultAndroidApiBaseUrl,
                    ),
                  ),
                  if (testResult != null) ...[
                    const SizedBox(height: 10),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: (testResult!.ok
                                ? ObsidianPalette.emerald
                                : ObsidianPalette.rose)
                            .withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: (testResult!.ok
                                  ? ObsidianPalette.emerald
                                  : ObsidianPalette.rose)
                              .withValues(alpha: 0.35),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            testResult!.message,
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w500,
                              color: testResult!.ok
                                  ? ObsidianPalette.emerald
                                  : const Color(0xFFFDA4AF),
                            ),
                          ),
                          if (testResult!.normalizedUrl.isNotEmpty) ...[
                            const SizedBox(height: 2),
                            Text(
                              testResult!.normalizedUrl,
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
            actions: [
              TextButton(
                onPressed: testing
                    ? null
                    : () {
                        ctrl.text = getDefaultApiBaseUrl();
                        setDialogState(() => testResult = null);
                      },
                child: const Text('Reset Default'),
              ),
              OutlinedButton.icon(
                onPressed: testing
                    ? null
                    : () async {
                        setDialogState(() => testing = true);
                        final res =
                            await ApiClient.instance.testConnection(ctrl.text);
                        if (!ctx.mounted) return;
                        if (res.normalizedUrl.isNotEmpty) {
                          ctrl.text = res.normalizedUrl;
                        }
                        setDialogState(() {
                          testing = false;
                          testResult = res;
                        });
                      },
                icon: testing
                    ? const SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.network_check_rounded, size: 16),
                label: const Text('Tes Koneksi'),
              ),
              OutlinedButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Batal'),
              ),
              ElevatedButton(
                onPressed: () => Navigator.of(ctx).pop(ctrl.text),
                child: const Text('Simpan URL'),
              ),
            ],
          ),
        ),
      );
      if (saved != null && saved.trim().isNotEmpty && mounted) {
        await ApiClient.instance.setBaseUrl(saved);
        if (mounted) {
          setState(() {});
          AppToast.info(
            context,
            'URL server diatur ke ${ApiClient.instance.baseUrl}',
          );
        }
      }
    } finally {
      ctrl.dispose();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: ObsidianPalette.canvas,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 32),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                children: [
                  Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(
                      color: ObsidianPalette.surface,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(color: ObsidianPalette.borderStrong),
                    ),
                    child: const Icon(
                      Icons.auto_stories_rounded,
                      color: ObsidianPalette.cobalt,
                      size: 24,
                    ),
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Masuk ke Jurnal PKL Smart',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 23,
                      fontWeight: FontWeight.w600,
                      letterSpacing: -0.4,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Catat kegiatan PKL harian dengan cepat dan unduh file Word (.docx) resmi siap cetak.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 13,
                      color: ObsidianPalette.textSecondary,
                      height: 1.45,
                    ),
                  ),
                  const SizedBox(height: 26),
                  MinimalSurface(
                    padding: const EdgeInsets.all(24),
                    child: Form(
                      key: _formKey,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (_serverError != null) ...[
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color:
                                    ObsidianPalette.rose.withValues(alpha: 0.12),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: ObsidianPalette.rose
                                      .withValues(alpha: 0.35),
                                ),
                              ),
                              child: Text(
                                _serverError!,
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  color: Color(0xFFFDA4AF),
                                ),
                              ),
                            ),
                            const SizedBox(height: 14),
                          ],
                          TextFormField(
                            controller: _identifierCtrl,
                            keyboardType: TextInputType.emailAddress,
                            textInputAction: TextInputAction.next,
                            decoration: const InputDecoration(
                              labelText: 'Email atau Username',
                              hintText: 'nama@sekolah.sch.id',
                            ),
                            validator: (val) {
                              if (val == null || val.trim().length < 2) {
                                return 'Masukkan email atau username Anda';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: 14),
                          TextFormField(
                            controller: _passwordCtrl,
                            obscureText: _obscurePassword,
                            textInputAction: TextInputAction.done,
                            onFieldSubmitted: (_) => _submit(),
                            decoration: InputDecoration(
                              labelText: 'Password',
                              hintText: '••••••••',
                              suffixIcon: IconButton(
                                onPressed: () => setState(
                                  () => _obscurePassword = !_obscurePassword,
                                ),
                                icon: Icon(
                                  _obscurePassword
                                      ? Icons.visibility_outlined
                                      : Icons.visibility_off_outlined,
                                  size: 18,
                                ),
                              ),
                            ),
                            validator: (val) {
                              if (val == null || val.isEmpty) {
                                return 'Password wajib diisi';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: 20),
                          ElevatedButton.icon(
                            onPressed: _submitting ? null : _submit,
                            icon: _submitting
                                ? const SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: ObsidianPalette.primaryInk,
                                    ),
                                  )
                                : const Icon(Icons.login_rounded, size: 17),
                            label: Text(_submitting ? 'Memproses...' : 'Masuk'),
                          ),
                          const SizedBox(height: 16),
                          const Divider(height: 1),
                          const SizedBox(height: 16),
                          const Text(
                            'Belum memiliki akun peserta PKL?',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 12,
                              color: ObsidianPalette.textSecondary,
                            ),
                          ),
                          const SizedBox(height: 10),
                          OutlinedButton.icon(
                            onPressed: () => context.go('/register'),
                            icon: const Icon(
                              Icons.person_add_alt_1_outlined,
                              size: 17,
                            ),
                            label: const Text('Daftar Akun Murid PKL'),
                          ),
                          const SizedBox(height: 12),
                          TextButton.icon(
                            onPressed: _openServerUrlDialog,
                            icon: const Icon(Icons.dns_outlined, size: 14),
                            label: const Text(
                              'Atur URL Backend API',
                              style: TextStyle(fontSize: 11.5),
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Server aktif: ${ApiClient.instance.baseUrl}',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 11,
                              color: ObsidianPalette.textMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
