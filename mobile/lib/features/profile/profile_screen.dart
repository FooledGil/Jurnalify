import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/obsidian_theme.dart';
import '../../core/utils/app_toast.dart';
import '../../core/utils/date_format_id.dart';
import '../../models/models.dart';
import '../../providers/app_providers.dart';
import '../../widgets/obsidian_widgets.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  final _formKey = GlobalKey<FormState>();
  bool _loading = true;
  bool _saving = false;
  String? _error;
  ProfileCompleteness? _completeness;

  final _fullNameCtrl = TextEditingController();
  String _gender = '';
  final _nisnCtrl = TextEditingController();
  final _classCtrl = TextEditingController();
  final _expertiseCtrl = TextEditingController();
  final _birthCtrl = TextEditingController();
  final _bloodCtrl = TextEditingController();
  final _studentPhoneCtrl = TextEditingController();
  final _schoolCtrl = TextEditingController();
  final _schoolAddrCtrl = TextEditingController();
  final _parentNameCtrl = TextEditingController();
  final _parentPhoneCtrl = TextEditingController();
  final _parentAddrCtrl = TextEditingController();
  final _companyCtrl = TextEditingController();
  final _businessCtrl = TextEditingController();
  final _companyAddrCtrl = TextEditingController();
  final _companyPhoneCtrl = TextEditingController();
  final _leaderCtrl = TextEditingController();
  final _instructorCtrl = TextEditingController();
  final _teacherCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  String _pklStartDate = '';
  String _pklEndDate = '';
  String _timezone = 'Asia/Jakarta';
  final _startTimeCtrl = TextEditingController(text: '08:00');
  final _endTimeCtrl = TextEditingController(text: '16:00');
  List<int> _activeWorkdays = [1, 2, 3, 4, 5];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in [
      _fullNameCtrl,
      _nisnCtrl,
      _classCtrl,
      _expertiseCtrl,
      _birthCtrl,
      _bloodCtrl,
      _studentPhoneCtrl,
      _schoolCtrl,
      _schoolAddrCtrl,
      _parentNameCtrl,
      _parentPhoneCtrl,
      _parentAddrCtrl,
      _companyCtrl,
      _businessCtrl,
      _companyAddrCtrl,
      _companyPhoneCtrl,
      _leaderCtrl,
      _instructorCtrl,
      _teacherCtrl,
      _cityCtrl,
      _startTimeCtrl,
      _endTimeCtrl,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final res =
          await ref.read(profileServiceProvider).getProfile(studentId);
      if (!mounted) return;
      final p = res.profile;
      _fullNameCtrl.text = p.fullName;
      _gender = p.gender ?? '';
      _nisnCtrl.text = p.nisn ?? '';
      _classCtrl.text = p.className ?? '';
      _expertiseCtrl.text = p.expertiseProgram ?? '';
      _birthCtrl.text = p.birthPlaceDate ?? '';
      _bloodCtrl.text = p.bloodType ?? '';
      _studentPhoneCtrl.text = p.studentPhone ?? '';
      _schoolCtrl.text = p.schoolName ?? '';
      _schoolAddrCtrl.text = p.schoolAddress ?? '';
      _parentNameCtrl.text = p.parentName ?? '';
      _parentPhoneCtrl.text = p.parentPhone ?? '';
      _parentAddrCtrl.text = p.parentAddress ?? '';
      _companyCtrl.text = p.companyName ?? '';
      _businessCtrl.text = p.businessField ?? '';
      _companyAddrCtrl.text = p.companyAddress ?? '';
      _companyPhoneCtrl.text = p.companyPhone ?? '';
      _leaderCtrl.text = p.companyLeaderName ?? '';
      _instructorCtrl.text = p.instructorName ?? '';
      _teacherCtrl.text = p.teacherName ?? '';
      _cityCtrl.text = p.city ?? '';
      _pklStartDate = p.pklStartDate ?? '';
      _pklEndDate = p.pklEndDate ?? '';
      _timezone = p.timezone;
      _startTimeCtrl.text = p.workSchedule?.startTime ?? '08:00';
      _endTimeCtrl.text = p.workSchedule?.endTime ?? '16:00';
      _activeWorkdays =
          List<int>.from(p.workSchedule?.activeWorkdays ?? [1, 2, 3, 4, 5]);
      setState(() {
        _completeness = res.completeness;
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

  Future<void> _pickDate({required bool isStart}) async {
    final seed = isStart ? _pklStartDate : _pklEndDate;
    final initial = seed.length == 10 ? parseIsoDateLocal(seed) : DateTime.now();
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
      } else {
        _pklEndDate = iso;
      }
    });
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

  String? _opt(TextEditingController c) =>
      c.text.trim().isEmpty ? null : c.text.trim();

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (_pklStartDate.isNotEmpty &&
        _pklEndDate.isNotEmpty &&
        _pklEndDate.compareTo(_pklStartDate) < 0) {
      AppToast.error(
        context,
        'Tanggal selesai PKL tidak boleh sebelum tanggal mulai PKL.',
      );
      return;
    }

    setState(() => _saving = true);
    try {
      final studentId = ref.read(appSessionProvider).activeStudentId;
      final res = await ref.read(profileServiceProvider).updateProfile({
        'fullName': _fullNameCtrl.text.trim(),
        'gender': _gender.isEmpty ? null : _gender,
        'nisn': _opt(_nisnCtrl),
        'className': _opt(_classCtrl),
        'expertiseProgram': _opt(_expertiseCtrl),
        'birthPlaceDate': _opt(_birthCtrl),
        'bloodType': _opt(_bloodCtrl),
        'schoolName': _opt(_schoolCtrl),
        'schoolAddress': _opt(_schoolAddrCtrl),
        'studentPhone': _opt(_studentPhoneCtrl),
        'parentName': _opt(_parentNameCtrl),
        'parentAddress': _opt(_parentAddrCtrl),
        'parentPhone': _opt(_parentPhoneCtrl),
        'companyName': _opt(_companyCtrl),
        'businessField': _opt(_businessCtrl),
        'companyAddress': _opt(_companyAddrCtrl),
        'companyPhone': _opt(_companyPhoneCtrl),
        'companyLeaderName': _opt(_leaderCtrl),
        'instructorName': _opt(_instructorCtrl),
        'teacherName': _opt(_teacherCtrl),
        'city': _opt(_cityCtrl),
        'pklStartDate': _pklStartDate.isEmpty ? null : _pklStartDate,
        'pklEndDate': _pklEndDate.isEmpty ? null : _pklEndDate,
        'timezone': _timezone,
        'activeWorkdays': _activeWorkdays,
        'startTime': _opt(_startTimeCtrl),
        'endTime': _opt(_endTimeCtrl),
      }, studentId);

      await ref.read(appSessionProvider.notifier).refreshUser();
      ref.read(dataSyncProvider).invalidateProfile();
      if (!mounted) return;
      setState(() {
        _completeness = res.completeness;
        _saving = false;
      });
      AppToast.success(
        context,
        'Profil PKL dan jadwal hari kerja berhasil disimpan.',
      );
    } catch (e) {
      if (mounted) {
        setState(() => _saving = false);
        AppToast.error(context, getApiErrorMessage(e));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1020),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Profil & Jadwal PKL (Form-1)',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 3),
              const Text(
                'Lengkapi biodata peserta, informasi sekolah, dunia kerja, dan jadwal hari kerja PKL.',
                style: TextStyle(
                  fontSize: 12.5,
                  color: ObsidianPalette.textSecondary,
                ),
              ),
              const SizedBox(height: 18),

              if (_loading)
                const LoadingStateWidget(message: 'Memuat profil PKL...')
              else if (_error != null)
                ErrorStateWidget(message: _error!, onRetry: _load)
              else
                Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (_completeness != null) ...[
                        MinimalSurface(
                          padding: const EdgeInsets.all(18),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  const Expanded(
                                    child: Text(
                                      'Kelengkapan Data Ekspor Form-1',
                                      style: TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                  StatusPill(
                                    label: _completeness!.isComplete
                                        ? 'Lengkap 100%'
                                        : '${_completeness!.percentage}% Terisi',
                                    color: _completeness!.isComplete
                                        ? ObsidianPalette.emerald
                                        : ObsidianPalette.amber,
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                              ScoreTicksMeter(
                                percentage: _completeness!.percentage,
                                isComplete: _completeness!.isComplete,
                              ),
                              if (_completeness!.missingFields.isNotEmpty) ...[
                                const SizedBox(height: 10),
                                Text(
                                  'Belum terisi: ${_completeness!.missingFields.map((e) => e.label).join(', ')}',
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: ObsidianPalette.amber,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],

                      MinimalSurface(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Identitas Peserta PKL',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                                color: ObsidianPalette.cobalt,
                              ),
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _fullNameCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Nama Lengkap *',
                              ),
                              validator: (v) =>
                                  (v == null || v.trim().length < 2)
                                      ? 'Nama minimal 2 karakter'
                                      : null,
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _nisnCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'NISN / Identitas Peserta',
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: DropdownButtonFormField<String>(
                                    initialValue: _gender,
                                    dropdownColor: ObsidianPalette.surface,
                                    decoration: const InputDecoration(
                                      labelText: 'Jenis Kelamin',
                                    ),
                                    items: const [
                                      DropdownMenuItem(
                                        value: '',
                                        child: Text('Pilih...'),
                                      ),
                                      DropdownMenuItem(
                                        value: 'L',
                                        child: Text('Laki-laki'),
                                      ),
                                      DropdownMenuItem(
                                        value: 'P',
                                        child: Text('Perempuan'),
                                      ),
                                    ],
                                    onChanged: (v) {
                                      if (v != null) setState(() => _gender = v);
                                    },
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _studentPhoneCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'No. HP Peserta',
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: TextFormField(
                                    controller: _bloodCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Golongan Darah',
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            TextFormField(
                              controller: _birthCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Tempat, Tanggal Lahir',
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),

                      MinimalSurface(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Identitas Sekolah & Orang Tua / Wali',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                                color: ObsidianPalette.cobalt,
                              ),
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _schoolCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Nama Sekolah (SMK)',
                              ),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _classCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Kelas',
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: TextFormField(
                                    controller: _expertiseCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Konsentrasi Keahlian',
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            TextFormField(
                              controller: _schoolAddrCtrl,
                              maxLines: 2,
                              decoration: const InputDecoration(
                                labelText: 'Alamat Sekolah',
                              ),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _parentNameCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Nama Orang Tua / Wali',
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: TextFormField(
                                    controller: _parentPhoneCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'No. HP Wali',
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            TextFormField(
                              controller: _parentAddrCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Alamat Orang Tua / Wali',
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),

                      MinimalSurface(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Dunia Kerja (IDUKA) & Pembimbing',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                                color: ObsidianPalette.cobalt,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _companyCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Nama Dunia Kerja / IDUKA',
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: TextFormField(
                                    controller: _businessCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Bidang Usaha',
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            TextFormField(
                              controller: _companyAddrCtrl,
                              maxLines: 2,
                              decoration: const InputDecoration(
                                labelText: 'Alamat Dunia Kerja',
                              ),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _companyPhoneCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Telepon Dunia Kerja',
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: TextFormField(
                                    controller: _cityCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Kota',
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            TextFormField(
                              controller: _leaderCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Nama Pimpinan Dunia Kerja',
                              ),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _instructorCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Nama Instruktur Dunia Kerja',
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: TextFormField(
                                    controller: _teacherCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Nama Guru Pembimbing PKL',
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),

                      MinimalSurface(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Periode & Jadwal Hari Kerja PKL',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                                color: ObsidianPalette.cobalt,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                Expanded(
                                  child: InkWell(
                                    onTap: () => _pickDate(isStart: true),
                                    child: InputDecorator(
                                      decoration: const InputDecoration(
                                        labelText: 'Hari Pertama Hadir PKL',
                                        suffixIcon: Icon(
                                          Icons.calendar_today_outlined,
                                          size: 16,
                                        ),
                                      ),
                                      child: Text(
                                        _pklStartDate.isEmpty
                                            ? 'Belum dipilih'
                                            : formatIndonesianDate(
                                                _pklStartDate,
                                                includeWeekday: false,
                                              ),
                                      ),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: InkWell(
                                    onTap: () => _pickDate(isStart: false),
                                    child: InputDecorator(
                                      decoration: const InputDecoration(
                                        labelText: 'Tanggal Selesai PKL',
                                        suffixIcon: Icon(
                                          Icons.event_outlined,
                                          size: 16,
                                        ),
                                      ),
                                      child: Text(
                                        _pklEndDate.isEmpty
                                            ? 'Belum dipilih'
                                            : formatIndonesianDate(
                                                _pklEndDate,
                                                includeWeekday: false,
                                              ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            const Text(
                              'Hari Kerja Aktif Tempat PKL',
                              style: TextStyle(
                                fontSize: 12,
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
                                  label: Text(day.fullLabel),
                                  selected: active,
                                  selectedColor: ObsidianPalette.cobalt
                                      .withValues(alpha: 0.24),
                                  checkmarkColor: ObsidianPalette.cobalt,
                                  labelStyle: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: active
                                        ? ObsidianPalette.cobalt
                                        : ObsidianPalette.textSecondary,
                                  ),
                                  onSelected: (_) => _toggleDay(day.id),
                                );
                              }).toList(),
                            ),
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _startTimeCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Jam Masuk (24 jam)',
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: TextFormField(
                                    controller: _endTimeCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Jam Pulang (24 jam)',
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            DropdownButtonFormField<String>(
                              initialValue: _timezone,
                              dropdownColor: ObsidianPalette.surface,
                              decoration: const InputDecoration(
                                labelText: 'Zona Waktu',
                              ),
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
                      ),
                      const SizedBox(height: 16),
                      Align(
                        alignment: Alignment.centerRight,
                        child: ElevatedButton.icon(
                          onPressed: _saving ? null : _save,
                          icon: const Icon(Icons.save_outlined, size: 17),
                          label: Text(
                            _saving
                                ? 'Menyimpan...'
                                : 'Simpan Profil & Jadwal PKL',
                          ),
                        ),
                      ),
                      const SizedBox(height: 24),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
