import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../core/utils/date_format_id.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';

class _WizardStepMeta {
  const _WizardStepMeta(this.title, this.icon);

  final String title;
  final IconData icon;
}

const List<_WizardStepMeta> _kWizardSteps = [
  _WizardStepMeta('Akun & Biodata', Icons.badge_outlined),
  _WizardStepMeta('Sekolah & Wali', Icons.school_outlined),
  _WizardStepMeta('Tempat PKL', Icons.business_outlined),
  _WizardStepMeta('Hari Mulai & Jadwal', Icons.calendar_month_outlined),
];

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _stepFormKeys = List.generate(4, (_) => GlobalKey<FormState>());
  int _step = 0;
  bool _submitting = false;
  String? _serverError;

  // Step 1: Akun & Biodata
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _usernameCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _confirmPasswordCtrl = TextEditingController();
  final _nisnCtrl = TextEditingController();
  String _gender = 'L';
  final _studentPhoneCtrl = TextEditingController();
  final _birthPlaceDateCtrl = TextEditingController();
  final _bloodTypeCtrl = TextEditingController();

  // Step 2: Sekolah & Wali
  final _schoolNameCtrl = TextEditingController();
  final _classNameCtrl = TextEditingController();
  final _expertiseProgramCtrl = TextEditingController();
  final _schoolAddressCtrl = TextEditingController();
  final _parentNameCtrl = TextEditingController();
  final _parentPhoneCtrl = TextEditingController();
  final _parentAddressCtrl = TextEditingController();

  // Step 3: Tempat PKL
  final _companyNameCtrl = TextEditingController();
  final _businessFieldCtrl = TextEditingController();
  final _companyAddressCtrl = TextEditingController();
  final _companyPhoneCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _companyLeaderCtrl = TextEditingController();
  final _instructorCtrl = TextEditingController();
  final _teacherCtrl = TextEditingController();

  // Step 4: Hari Mulai & Jadwal
  late String _pklStartDate = getLocalIsoDate();
  late String _pklEndDate = shiftIsoDate(getLocalIsoDate(), 90);
  String _timezone = 'Asia/Jakarta';
  final _startTimeCtrl = TextEditingController(text: '08:00');
  final _endTimeCtrl = TextEditingController(text: '16:00');
  List<int> _activeWorkdays = [1, 2, 3, 4, 5];

  @override
  void dispose() {
    for (final c in [
      _nameCtrl,
      _emailCtrl,
      _usernameCtrl,
      _passwordCtrl,
      _confirmPasswordCtrl,
      _nisnCtrl,
      _studentPhoneCtrl,
      _birthPlaceDateCtrl,
      _bloodTypeCtrl,
      _schoolNameCtrl,
      _classNameCtrl,
      _expertiseProgramCtrl,
      _schoolAddressCtrl,
      _parentNameCtrl,
      _parentPhoneCtrl,
      _parentAddressCtrl,
      _companyNameCtrl,
      _businessFieldCtrl,
      _companyAddressCtrl,
      _companyPhoneCtrl,
      _cityCtrl,
      _companyLeaderCtrl,
      _instructorCtrl,
      _teacherCtrl,
      _startTimeCtrl,
      _endTimeCtrl,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  void _toggleDay(int dayId) {
    setState(() {
      if (_activeWorkdays.contains(dayId)) {
        if (_activeWorkdays.length == 1) return;
        _activeWorkdays = _activeWorkdays.where((d) => d != dayId).toList();
      } else {
        _activeWorkdays = [..._activeWorkdays, dayId]..sort();
      }
    });
  }

  Future<void> _pickDate({required bool isStart}) async {
    final initial = parseIsoDateLocal(isStart ? _pklStartDate : _pklEndDate);
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(2024, 1, 1),
      lastDate: DateTime(2030, 12, 31),
    );
    if (picked == null) return;
    final iso = formatIsoDateLocal(picked);
    setState(() {
      if (isStart) {
        _pklStartDate = iso;
        if (_pklEndDate.compareTo(iso) < 0) {
          _pklEndDate = shiftIsoDate(iso, 90);
        }
      } else {
        _pklEndDate = iso;
      }
    });
  }

  void _nextStep() {
    final valid = _stepFormKeys[_step].currentState?.validate() ?? false;
    if (!valid) return;
    if (_step < _kWizardSteps.length - 1) {
      setState(() => _step++);
    }
  }

  Future<void> _submit() async {
    final valid = _stepFormKeys[3].currentState?.validate() ?? false;
    if (!valid) return;
    if (_pklEndDate.compareTo(_pklStartDate) < 0) {
      setState(() {
        _serverError =
            'Tanggal selesai PKL tidak boleh sebelum tanggal mulai PKL.';
      });
      return;
    }

    setState(() {
      _submitting = true;
      _serverError = null;
    });

    try {
      await ref.read(appSessionProvider.notifier).register({
        'name': _nameCtrl.text.trim(),
        'email': _emailCtrl.text.trim(),
        if (_usernameCtrl.text.trim().isNotEmpty)
          'username': _usernameCtrl.text.trim(),
        'password': _passwordCtrl.text,
        'gender': _gender,
        'nisn': _nisnCtrl.text.trim(),
        'className': _classNameCtrl.text.trim(),
        'expertiseProgram': _expertiseProgramCtrl.text.trim(),
        if (_birthPlaceDateCtrl.text.trim().isNotEmpty)
          'birthPlaceDate': _birthPlaceDateCtrl.text.trim(),
        'bloodType': _bloodTypeCtrl.text.trim().isEmpty
            ? '-'
            : _bloodTypeCtrl.text.trim(),
        'schoolName': _schoolNameCtrl.text.trim(),
        'schoolAddress': _schoolAddressCtrl.text.trim(),
        'studentPhone': _studentPhoneCtrl.text.trim(),
        if (_parentNameCtrl.text.trim().isNotEmpty)
          'parentName': _parentNameCtrl.text.trim(),
        if (_parentPhoneCtrl.text.trim().isNotEmpty)
          'parentPhone': _parentPhoneCtrl.text.trim(),
        if (_parentAddressCtrl.text.trim().isNotEmpty)
          'parentAddress': _parentAddressCtrl.text.trim(),
        'companyName': _companyNameCtrl.text.trim(),
        'businessField': _businessFieldCtrl.text.trim(),
        'companyAddress': _companyAddressCtrl.text.trim(),
        'companyPhone': _companyPhoneCtrl.text.trim(),
        if (_companyLeaderCtrl.text.trim().isNotEmpty)
          'companyLeaderName': _companyLeaderCtrl.text.trim(),
        'instructorName': _instructorCtrl.text.trim(),
        'teacherName': _teacherCtrl.text.trim(),
        'city': _cityCtrl.text.trim(),
        'pklStartDate': _pklStartDate,
        'pklEndDate': _pklEndDate,
        'timezone': _timezone,
        'activeWorkdays': _activeWorkdays,
        'startTime': _startTimeCtrl.text.trim(),
        'endTime': _endTimeCtrl.text.trim(),
      });
      if (!mounted) return;
      AppToast.success(
        context,
        'Pendaftaran berhasil! Seluruh profil PKL & jadwalmu sudah 100% siap.',
      );
      context.go('/dashboard');
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _serverError = getApiErrorMessage(
          e,
          'Pendaftaran gagal. Silakan periksa data Anda.',
        );
      });
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: ObsidianPalette.canvas,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 680),
              child: Column(
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    decoration: BoxDecoration(
                      color: ObsidianPalette.surface,
                      borderRadius: BorderRadius.circular(15),
                      border: Border.all(color: ObsidianPalette.borderStrong),
                    ),
                    child: const Icon(
                      Icons.auto_stories_rounded,
                      color: ObsidianPalette.cobalt,
                      size: 22,
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Daftar & Lengkapi Profil PKL',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w600,
                      letterSpacing: -0.4,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Lengkapi data satu kali di awal agar seluruh Form-1 hingga Form-5 DOCX langsung siap ekspor.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 12.5,
                      color: ObsidianPalette.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 20),

                  // Step indicator bar
                  Wrap(
                    alignment: WrapAlignment.center,
                    spacing: 8,
                    runSpacing: 8,
                    children: List.generate(_kWizardSteps.length, (i) {
                      final meta = _kWizardSteps[i];
                      final active = i == _step;
                      final done = i < _step;
                      return Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 7,
                        ),
                        decoration: BoxDecoration(
                          color: active
                              ? ObsidianPalette.primaryWhite
                              : done
                                  ? ObsidianPalette.emerald
                                      .withValues(alpha: 0.14)
                                  : ObsidianPalette.surface,
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(
                            color: active
                                ? ObsidianPalette.primaryWhite
                                : done
                                    ? ObsidianPalette.emerald
                                        .withValues(alpha: 0.4)
                                    : ObsidianPalette.border,
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              done ? Icons.check_rounded : meta.icon,
                              size: 14,
                              color: active
                                  ? ObsidianPalette.primaryInk
                                  : done
                                      ? ObsidianPalette.emerald
                                      : ObsidianPalette.textSecondary,
                            ),
                            const SizedBox(width: 6),
                            Text(
                              '${i + 1}. ${meta.title}',
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight:
                                    active ? FontWeight.w700 : FontWeight.w500,
                                color: active
                                    ? ObsidianPalette.primaryInk
                                    : done
                                        ? ObsidianPalette.emerald
                                        : ObsidianPalette.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      );
                    }),
                  ),
                  const SizedBox(height: 18),

                  MinimalSurface(
                    padding: const EdgeInsets.all(20),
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

                        if (_step == 0) _buildStep1(),
                        if (_step == 1) _buildStep2(),
                        if (_step == 2) _buildStep3(),
                        if (_step == 3) _buildStep4(),

                        const SizedBox(height: 22),
                        Row(
                          children: [
                            if (_step > 0)
                              OutlinedButton.icon(
                                onPressed: _submitting
                                    ? null
                                    : () => setState(() => _step--),
                                icon:
                                    const Icon(Icons.arrow_back_rounded, size: 16),
                                label: const Text('Sebelumnya'),
                              )
                            else
                              TextButton.icon(
                                onPressed: () => context.go('/login'),
                                icon: const Icon(
                                  Icons.arrow_back_rounded,
                                  size: 16,
                                ),
                                label: const Text('Kembali ke Login'),
                              ),
                            const Spacer(),
                            if (_step < _kWizardSteps.length - 1)
                              ElevatedButton.icon(
                                onPressed: _nextStep,
                                icon: const Icon(
                                  Icons.arrow_forward_rounded,
                                  size: 16,
                                ),
                                label: const Text('Lanjut'),
                              )
                            else
                              ElevatedButton.icon(
                                onPressed: _submitting ? null : _submit,
                                icon: _submitting
                                    ? const SizedBox(
                                        width: 15,
                                        height: 15,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: ObsidianPalette.primaryInk,
                                        ),
                                      )
                                    : const Icon(
                                        Icons.person_add_alt_1_outlined,
                                        size: 16,
                                      ),
                                label: Text(
                                  _submitting
                                      ? 'Mendaftarkan...'
                                      : 'Selesai & Masuk',
                                ),
                              ),
                          ],
                        ),
                      ],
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

  Widget _buildStep1() {
    return Form(
      key: _stepFormKeys[0],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Langkah 1: Akun & Biodata Peserta',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 14),
          TextFormField(
            controller: _nameCtrl,
            decoration: const InputDecoration(labelText: 'Nama Lengkap *'),
            validator: (v) => (v == null || v.trim().length < 2)
                ? 'Nama lengkap minimal 2 karakter'
                : null,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Email *'),
                  validator: (v) => (v == null || !v.contains('@'))
                      ? 'Format email tidak valid'
                      : null,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _usernameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Username (opsional)',
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _passwordCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(
                    labelText: 'Password (min. 8 karakter) *',
                  ),
                  validator: (v) => (v == null || v.length < 8)
                      ? 'Password minimal 8 karakter'
                      : null,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _confirmPasswordCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(
                    labelText: 'Konfirmasi Password *',
                  ),
                  validator: (v) => v != _passwordCtrl.text
                      ? 'Konfirmasi password tidak cocok'
                      : null,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _nisnCtrl,
                  decoration: const InputDecoration(
                    labelText: 'NISN / Identitas Peserta *',
                  ),
                  validator: (v) => (v == null || v.trim().length < 4)
                      ? 'NISN wajib diisi'
                      : null,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: _gender,
                  dropdownColor: ObsidianPalette.surface,
                  decoration: const InputDecoration(
                    labelText: 'Jenis Kelamin *',
                  ),
                  items: const [
                    DropdownMenuItem(value: 'L', child: Text('Laki-laki')),
                    DropdownMenuItem(value: 'P', child: Text('Perempuan')),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _gender = v);
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _studentPhoneCtrl,
            keyboardType: TextInputType.phone,
            decoration: const InputDecoration(labelText: 'Nomor HP Peserta *'),
            validator: (v) => (v == null || v.trim().length < 6)
                ? 'Nomor HP peserta wajib diisi'
                : null,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                flex: 2,
                child: TextFormField(
                  controller: _birthPlaceDateCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Tempat, Tanggal Lahir (opsional)',
                    hintText: 'Bandung, 10 Mei 2008',
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _bloodTypeCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Gol. Darah',
                    hintText: 'O / A / B / AB',
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStep2() {
    return Form(
      key: _stepFormKeys[1],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Langkah 2: Identitas Sekolah & Orang Tua / Wali',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 14),
          TextFormField(
            controller: _schoolNameCtrl,
            decoration: const InputDecoration(labelText: 'Nama Sekolah (SMK) *'),
            validator: (v) => (v == null || v.trim().length < 3)
                ? 'Nama sekolah wajib diisi'
                : null,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _classNameCtrl,
                  decoration: const InputDecoration(labelText: 'Kelas *'),
                  validator: (v) => (v == null || v.trim().length < 2)
                      ? 'Kelas wajib diisi'
                      : null,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _expertiseProgramCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Konsentrasi Keahlian *',
                  ),
                  validator: (v) => (v == null || v.trim().length < 2)
                      ? 'Konsentrasi keahlian wajib diisi'
                      : null,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _schoolAddressCtrl,
            maxLines: 2,
            decoration: const InputDecoration(labelText: 'Alamat Sekolah *'),
            validator: (v) => (v == null || v.trim().length < 5)
                ? 'Alamat sekolah wajib diisi'
                : null,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _parentNameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Nama Orang Tua / Wali (opsional)',
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _parentPhoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'No. HP Wali (opsional)',
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _parentAddressCtrl,
            decoration: const InputDecoration(
              labelText: 'Alamat Orang Tua / Wali (opsional)',
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStep3() {
    return Form(
      key: _stepFormKeys[2],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Langkah 3: Identitas Dunia Kerja (IDUKA) & Pembimbing',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 14),
          TextFormField(
            controller: _companyNameCtrl,
            decoration: const InputDecoration(
              labelText: 'Nama Dunia Kerja / Perusahaan *',
            ),
            validator: (v) => (v == null || v.trim().length < 2)
                ? 'Nama dunia kerja wajib diisi'
                : null,
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _businessFieldCtrl,
            decoration: const InputDecoration(
              labelText: 'Bidang Usaha / Jenis Kegiatan *',
            ),
            validator: (v) => (v == null || v.trim().length < 2)
                ? 'Bidang usaha wajib diisi'
                : null,
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _companyAddressCtrl,
            maxLines: 2,
            decoration: const InputDecoration(
              labelText: 'Alamat Dunia Kerja *',
            ),
            validator: (v) => (v == null || v.trim().length < 5)
                ? 'Alamat dunia kerja wajib diisi'
                : null,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _companyPhoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'Telepon Dunia Kerja *',
                  ),
                  validator: (v) => (v == null || v.trim().length < 5)
                      ? 'Nomor telepon wajib diisi'
                      : null,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _cityCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Kota Tempat PKL *',
                  ),
                  validator: (v) => (v == null || v.trim().length < 2)
                      ? 'Kota wajib diisi'
                      : null,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _companyLeaderCtrl,
            decoration: const InputDecoration(
              labelText: 'Nama Pimpinan Dunia Kerja (opsional)',
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _instructorCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Nama Instruktur Dunia Kerja *',
                  ),
                  validator: (v) => (v == null || v.trim().length < 2)
                      ? 'Nama instruktur wajib diisi'
                      : null,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _teacherCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Nama Guru Pembimbing PKL *',
                  ),
                  validator: (v) => (v == null || v.trim().length < 2)
                      ? 'Nama guru pembimbing wajib diisi'
                      : null,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStep4() {
    return Form(
      key: _stepFormKeys[3],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Langkah 4: Hari Pertama Hadir & Jadwal Kerja PKL',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 6),
          const Text(
            'Tanggal mulai PKL tidak harus tanggal 1. Pilih tanggal efektif hari pertama masuk sesuai tempat PKL.',
            style: TextStyle(
              fontSize: 12,
              color: ObsidianPalette.textSecondary,
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: InkWell(
                  key: const Key('pick-pkl-start-date'),
                  onTap: () => _pickDate(isStart: true),
                  borderRadius: BorderRadius.circular(12),
                  child: InputDecorator(
                    decoration: const InputDecoration(
                      labelText: 'Hari Pertama Hadir PKL *',
                      suffixIcon: Icon(Icons.calendar_today_outlined, size: 17),
                    ),
                    child: Text(
                      formatIndonesianDate(_pklStartDate, includeWeekday: false),
                      style: const TextStyle(fontSize: 13),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: InkWell(
                  key: const Key('pick-pkl-end-date'),
                  onTap: () => _pickDate(isStart: false),
                  borderRadius: BorderRadius.circular(12),
                  child: InputDecorator(
                    decoration: const InputDecoration(
                      labelText: 'Perkiraan Selesai PKL *',
                      suffixIcon: Icon(Icons.event_outlined, size: 17),
                    ),
                    child: Text(
                      formatIndonesianDate(_pklEndDate, includeWeekday: false),
                      style: const TextStyle(fontSize: 13),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          BentoWell(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Preset Hari Kerja Tempat PKL',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: kWorkdayPresets.map((preset) {
                    final selected =
                        preset.days.length == _activeWorkdays.length &&
                            preset.days.every(_activeWorkdays.contains);
                    return ChoiceChip(
                      label: Text(preset.label),
                      selected: selected,
                      onSelected: (_) => setState(
                        () => _activeWorkdays = List<int>.from(preset.days),
                      ),
                      selectedColor: ObsidianPalette.primaryWhite,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: selected
                            ? ObsidianPalette.primaryInk
                            : ObsidianPalette.textSecondary,
                      ),
                      backgroundColor: ObsidianPalette.surface,
                    );
                  }).toList(),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Atau Pilih Hari Aktif Manual (min. 1 hari)',
                  style: TextStyle(
                    fontSize: 11.5,
                    color: ObsidianPalette.textSecondary,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: kWeekdays.map((day) {
                    final active = _activeWorkdays.contains(day.id);
                    return FilterChip(
                      label: Text(day.shortLabel),
                      selected: active,
                      onSelected: (_) => _toggleDay(day.id),
                      selectedColor:
                          ObsidianPalette.cobalt.withValues(alpha: 0.25),
                      checkmarkColor: ObsidianPalette.cobalt,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: active
                            ? ObsidianPalette.cobalt
                            : ObsidianPalette.textSecondary,
                      ),
                      backgroundColor: ObsidianPalette.surface,
                    );
                  }).toList(),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _startTimeCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Jam Masuk (24 jam)',
                    hintText: '08:00',
                  ),
                  validator: (v) => !RegExp(r'^\d{2}:\d{2}$').hasMatch(v ?? '')
                      ? 'Gunakan format HH:mm'
                      : null,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _endTimeCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Jam Pulang (24 jam)',
                    hintText: '16:00',
                  ),
                  validator: (v) => !RegExp(r'^\d{2}:\d{2}$').hasMatch(v ?? '')
                      ? 'Gunakan format HH:mm'
                      : null,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: _timezone,
            dropdownColor: ObsidianPalette.surface,
            decoration: const InputDecoration(labelText: 'Zona Waktu'),
            items: const [
              DropdownMenuItem(
                value: 'Asia/Jakarta',
                child: Text('WIB — Asia/Jakarta'),
              ),
              DropdownMenuItem(
                value: 'Asia/Makassar',
                child: Text('WITA — Asia/Makassar'),
              ),
              DropdownMenuItem(
                value: 'Asia/Jayapura',
                child: Text('WIT — Asia/Jayapura'),
              ),
            ],
            onChanged: (v) {
              if (v != null) setState(() => _timezone = v);
            },
          ),
        ],
      ),
    );
  }
}
