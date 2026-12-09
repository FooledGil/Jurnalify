import 'package:flutter/material.dart';

import '../core/theme/obsidian_theme.dart';

class TourStepSpec {
  const TourStepSpec({
    required this.sectionLabel,
    required this.title,
    required this.description,
    required this.details,
    required this.targetIds,
    required this.pointerTag,
  });

  final String sectionLabel;
  final String title;
  final String description;
  final List<String> details;
  final List<String> targetIds;
  final String pointerTag;
}

const List<TourStepSpec> kOnboardingSteps = [
  TourStepSpec(
    sectionLabel: 'Header & Jadwal Hari Ini',
    title: 'Status Jadwal Kerja & Pengingat Jurnal Harian',
    description:
        'Bagian atas ini langsung memberi tahu apakah hari ini termasuk Hari Kerja PKL atau Hari Libur sesuai jadwal yang kamu atur saat mendaftar, beserta jam kerja dan jumlah jurnal kerja yang belum lengkap.',
    details: [
      'Jadwal dihitung otomatis dari tanggal mulai masuk PKL (pklStartDate) dan hari kerja pilihan tempat PKL.',
      'Jika ada hari kerja sebelumnya yang terlewat, notifikasi pengingat muncul di bagian atas agar cepat dilengkapi.',
    ],
    targetIds: ['dash-header'],
    pointerTag: 'Pantau status jadwal & pengingat di sini',
  ),
  TourStepSpec(
    sectionLabel: 'Formulir Catatan Cepat Harian',
    title: 'Isi Kegiatan Harian Langsung (Tanpa Ketik Ulang di Word)',
    description:
        'Pusat pengisian aktivitas harian! Masukkan Judul Kegiatan, Unit Kerja/Bagian, dan catatan pekerjaan yang benar-benar kamu lakukan hari ini. Kamu bisa memilih Template Kegiatan atau Proyek Aktif sebagai acuan cepat.',
    details: [
      'Klik "Simpan Draf" untuk menyimpan sementara, atau "Simpan & Selesaikan Jurnal" jika catatan sudah final.',
      'Semua isianmu di sini langsung menyusun baris kronologis Nomor, Hari/Tanggal, Unit Kerja, dan Catatan pada Form-4 DOCX.',
    ],
    targetIds: ['quick-journal'],
    pointerTag: 'Section Catat Jurnal Harian',
  ),
  TourStepSpec(
    sectionLabel: 'Menu Profil PKL (Form-1)',
    title: 'Identitas Peserta, IDUKA, Pembimbing & Jadwal Kerja',
    description:
        'Halaman Profil PKL menyimpan seluruh biodata resmi Form-1 seperti NISN, sekolah, konsentrasi keahlian, pimpinan & alamat tempat PKL, instruktur, guru pembimbing, serta hari pertama mulai PKL dan hari kerja aktif.',
    details: [
      'Seluruh data identitas ini otomatis mengisi Sampul dan Form-1 file Microsoft Word secara konsisten.',
      'Mengubah hari mulai (pklStartDate) atau hari kerja di Profil akan menyesuaikan kalender dan daftar hadir.',
    ],
    targetIds: ['nav-profil', 'dash-profil-card', 'header-profil'],
    pointerTag: 'Atur biodata & jadwal di Profil PKL',
  ),
  TourStepSpec(
    sectionLabel: 'Menu Kehadiran (Form-2 & Form-3)',
    title: 'Absen 1-Klik: Hadir, Sakit, atau Izin Secara Eksplisit',
    description:
        'Mengisi jurnal TIDAK otomatis menandai kehadiran. Buka menu Kehadiran setiap hari kerja untuk mencatat status Hadir, Sakit, atau Izin secara langsung pada tanggal yang diinginkan.',
    details: [
      'Daftar tanggal aktif & status kehadiran otomatis mencetak lembar Daftar Hadir Form-2 (kolom Paraf tetap kosong).',
      'Total Hadir, Sakit, Izin Tertulis, dan Tanpa Keterangan langsung dijumlahkan pada tabel Rekapitulasi Form-3.',
    ],
    targetIds: ['nav-kehadiran', 'dash-absen-card', 'dash-absen-link'],
    pointerTag: 'Catat absensi harian di sini',
  ),
  TourStepSpec(
    sectionLabel: 'Menu Catatan Kegiatan (Form-5)',
    title: 'Laporan Terperinci & Penyematan Foto di Bagian C',
    description:
        'Gunakan menu Catatan Form-5 untuk membuat laporan kegiatan terperinci. Cukup pilih aktivitas harian yang sudah tercatat sehingga Nama Kegiatan, Agenda, Pelaksanaan, Hasil, dan foto bukti terisi otomatis.',
    details: [
      'Seluruh foto lampiran ditempatkan rapi ke dalam kotak C. Pelaksanaan Kegiatan pada dokumen Word.',
      'Kotak D. Catatan Instruktur otomatis dibiarkan kosong agar bisa ditulisi atau diparaf pembimbing IDUKA.',
    ],
    targetIds: ['nav-catatan', 'nav-jurnal'],
    pointerTag: 'Kelola foto Form-5 Bagian C di sini',
  ),
  TourStepSpec(
    sectionLabel: 'Ekspor Resmi Word & PDF',
    title: 'Download Dokumen PKL Siap Cetak Dalam 1 Klik',
    description:
        'Kapan pun laporan mingguan atau bulanan dibutuhkan, tekan Download DOCX Bulan Ini atau buka halaman Download DOCX untuk mengatur rentang tanggal, melihat preview isi formulir, dan mengunduh file .docx atau .pdf.',
    details: [
      'Tersedia pilihan cetak per formulir (Form-1 s.d. Form-5) maupun Bundel Lengkap sekaligus.',
      'Struktur tabel biru sekolah, pembagian halaman lanjutan, dan kolom tanda tangan dijaga tetap rapi.',
    ],
    targetIds: ['download-docx-card', 'download-docx', 'nav-dokumen'],
    pointerTag: 'Unduh file Word (.docx) otomatis di sini',
  ),
];

/// Holds GlobalKeys registered across screens so Spotlight can locate visible widgets.
class TourTargetRegistry {
  TourTargetRegistry._();

  static final Map<String, GlobalKey> _keys = {};

  static GlobalKey keyFor(String id) {
    return _keys.putIfAbsent(id, () => GlobalKey(debugLabel: 'tour-$id'));
  }

  static BuildContext? findContext(List<String> ids) {
    for (final id in ids) {
      final key = _keys[id];
      final ctx = key?.currentContext;
      if (ctx == null) continue;
      final ro = ctx.findRenderObject();
      if (ro is RenderBox && ro.hasSize && !ro.size.isEmpty) {
        return ctx;
      }
    }
    return null;
  }

  static Rect? findRect(List<String> ids) {
    final ctx = findContext(ids);
    if (ctx == null) return null;
    final ro = ctx.findRenderObject();
    if (ro is! RenderBox || !ro.attached) return null;
    final topLeft = ro.localToGlobal(Offset.zero);
    return topLeft & ro.size;
  }
}

class OnboardingGuideOverlay extends StatefulWidget {
  const OnboardingGuideOverlay({
    super.key,
    required this.open,
    required this.onClose,
    this.userName,
    this.reducedMotion = false,
  });

  final bool open;
  final VoidCallback onClose;
  final String? userName;
  final bool reducedMotion;

  @override
  State<OnboardingGuideOverlay> createState() => _OnboardingGuideOverlayState();
}

class _OnboardingGuideOverlayState extends State<OnboardingGuideOverlay>
    with SingleTickerProviderStateMixin {
  int _stepIdx = 0;
  Rect? _spotlightRect;
  late final AnimationController _bobController;

  @override
  void initState() {
    super.initState();
    _bobController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 950),
    );
    if (!widget.reducedMotion && widget.open) {
      _bobController.repeat(reverse: true);
    }
    if (widget.open) {
      _scheduleSync(scrollTarget: true);
    }
  }

  @override
  void didUpdateWidget(covariant OnboardingGuideOverlay oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.reducedMotion || !widget.open) {
      _bobController.stop();
    } else if (!_bobController.isAnimating) {
      _bobController.repeat(reverse: true);
    }
    if (widget.open && !oldWidget.open) {
      _stepIdx = 0;
      _spotlightRect = null;
      _scheduleSync(scrollTarget: true);
    }
  }

  @override
  void dispose() {
    _bobController.dispose();
    super.dispose();
  }

  void _scheduleSync({bool scrollTarget = false}) {
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted || !widget.open) return;
      final step = kOnboardingSteps[_stepIdx];
      if (scrollTarget) {
        final ctx = TourTargetRegistry.findContext(step.targetIds);
        if (ctx != null) {
          try {
            await Scrollable.ensureVisible(
              ctx,
              duration: widget.reducedMotion
                  ? Duration.zero
                  : const Duration(milliseconds: 280),
              curve: Curves.easeOutCubic,
              alignment: 0.45,
            );
          } catch (_) {
            // Target may reside outside a scrollable container (e.g. left sidebar).
          }
        }
      }
      if (!mounted) return;
      final found = TourTargetRegistry.findRect(step.targetIds);
      setState(() {
        _spotlightRect = found?.inflate(8);
      });
    });
  }

  void _goStep(int next) {
    setState(() {
      _stepIdx = next.clamp(0, kOnboardingSteps.length - 1);
    });
    _scheduleSync(scrollTarget: true);
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.open) return const SizedBox.shrink();

    final mq = MediaQuery.of(context);
    final size = mq.size;
    final step = kOnboardingSteps[_stepIdx];
    final isFirst = _stepIdx == 0;
    final isLast = _stepIdx == kOnboardingSteps.length - 1;

    // Place unboxed HUD cleanly away from cutout so user clearly sees the target widget.
    final rect = _spotlightRect;
    bool placeHudAtBottom = false;
    if (rect != null) {
      final spaceAbove = rect.top;
      final spaceBelow = size.height - rect.bottom;
      if (rect.top < 250 && spaceBelow >= spaceAbove) {
        placeHudAtBottom = true;
      }
    }

    return Positioned.fill(
      child: Material(
        type: MaterialType.transparency,
        child: Stack(
          children: [
            // 1. Darkens 100% of screen EXCEPT illuminated section cutout (tap passes/blocks overlay)
            GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () => _scheduleSync(),
              child: CustomPaint(
                size: size,
                painter: _SpotlightCutoutPainter(cutout: rect),
              ),
            ),

            // 2. Cobalt glowing border ring + animated pointer tag anchored next to target
            if (rect != null)
              AnimatedPositioned(
                duration: widget.reducedMotion
                    ? Duration.zero
                    : const Duration(milliseconds: 300),
                curve: Curves.easeOutCubic,
                left: rect.left.clamp(4.0, size.width - 40.0),
                top: rect.top.clamp(4.0, size.height - 40.0),
                width: rect.width.clamp(24.0, size.width - 8.0),
                height: rect.height.clamp(24.0, size.height - 8.0),
                child: IgnorePointer(
                  child: Container(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: ObsidianPalette.cobalt,
                        width: 2.2,
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: ObsidianPalette.cobalt.withValues(alpha: 0.28),
                          blurRadius: 14,
                          spreadRadius: 3,
                        ),
                      ],
                    ),
                  ),
                ),
              ),

            if (rect != null) _buildPointerBadge(size, rect, step.pointerTag),

            // 3. Detailed Unboxed Floating Explanation Text (no opaque box covering spotlight)
            AnimatedPositioned(
              duration: widget.reducedMotion
                  ? Duration.zero
                  : const Duration(milliseconds: 220),
              curve: Curves.easeOut,
              left: 16,
              right: 16,
              top: placeHudAtBottom ? null : mq.padding.top + 16,
              bottom: placeHudAtBottom ? mq.padding.bottom + 20 : null,
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 640),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Wrap(
                        alignment: WrapAlignment.center,
                        spacing: 6,
                        children: [
                          Text(
                            'PANDUAN ${_stepIdx + 1}/${kOnboardingSteps.length}',
                            style: const TextStyle(
                              color: ObsidianPalette.cobalt,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1.2,
                              shadows: [
                                Shadow(color: Colors.black, blurRadius: 12),
                              ],
                            ),
                          ),
                          const Text(
                            '•',
                            style: TextStyle(color: ObsidianPalette.cobalt),
                          ),
                          Text(
                            step.sectionLabel.toUpperCase(),
                            style: const TextStyle(
                              color: ObsidianPalette.cobalt,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1.0,
                              shadows: [
                                Shadow(color: Colors.black, blurRadius: 12),
                              ],
                            ),
                          ),
                          if (isFirst &&
                              widget.userName != null &&
                              widget.userName!.isNotEmpty)
                            Text(
                              '• HAI, ${widget.userName!.toUpperCase()}',
                              style: const TextStyle(
                                color: ObsidianPalette.cobalt,
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 1.0,
                                shadows: [
                                  Shadow(color: Colors.black, blurRadius: 12),
                                ],
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        step.title,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          shadows: [
                            Shadow(color: Colors.black, blurRadius: 14),
                          ],
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        step.description,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: Color(0xFFF4F4F5),
                          fontSize: 12.5,
                          height: 1.45,
                          shadows: [
                            Shadow(color: Colors.black, blurRadius: 14),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      ...step.details.map(
                        (tip) => Padding(
                          padding: const EdgeInsets.only(bottom: 4),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Padding(
                                padding: EdgeInsets.only(top: 2),
                                child: Icon(
                                  Icons.check_circle_outline_rounded,
                                  size: 14,
                                  color: ObsidianPalette.emerald,
                                ),
                              ),
                              const SizedBox(width: 6),
                              Flexible(
                                child: Text(
                                  tip,
                                  textAlign: TextAlign.left,
                                  style: const TextStyle(
                                    color: Color(0xFFE4E4E7),
                                    fontSize: 11.5,
                                    height: 1.35,
                                    shadows: [
                                      Shadow(color: Colors.black, blurRadius: 14),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xCC18181B),
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(
                            color: Colors.white.withValues(alpha: 0.16),
                          ),
                        ),
                        child: Wrap(
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 12,
                          runSpacing: 6,
                          children: [
                            if (!isFirst)
                              InkWell(
                                onTap: () => _goStep(_stepIdx - 1),
                                child: const Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.arrow_back_rounded,
                                      size: 14,
                                      color: ObsidianPalette.textPrimary,
                                    ),
                                    SizedBox(width: 4),
                                    Text(
                                      'Sebelumnya',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: ObsidianPalette.textPrimary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            if (isLast)
                              InkWell(
                                onTap: widget.onClose,
                                child: const Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.check_rounded,
                                      size: 15,
                                      color: ObsidianPalette.emerald,
                                    ),
                                    SizedBox(width: 4),
                                    Text(
                                      'Selesai & Mulai',
                                      style: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                        color: ObsidianPalette.emerald,
                                      ),
                                    ),
                                  ],
                                ),
                              )
                            else
                              InkWell(
                                onTap: () => _goStep(_stepIdx + 1),
                                child: const Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      'Lanjut',
                                      style: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                        color: ObsidianPalette.cobalt,
                                      ),
                                    ),
                                    SizedBox(width: 4),
                                    Icon(
                                      Icons.arrow_forward_rounded,
                                      size: 14,
                                      color: ObsidianPalette.cobalt,
                                    ),
                                  ],
                                ),
                              ),
                            Container(
                              width: 1,
                              height: 14,
                              color: Colors.white24,
                            ),
                            InkWell(
                              onTap: widget.onClose,
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    Icons.close_rounded,
                                    size: 14,
                                    color: ObsidianPalette.textSecondary,
                                  ),
                                  SizedBox(width: 4),
                                  Text(
                                    'Lewati Panduan',
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: ObsidianPalette.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPointerBadge(Size viewport, Rect rect, String tag) {
    final bool placeAbove = rect.bottom + 46 > viewport.height && rect.top > 70;
    final double badgeTop = placeAbove
        ? (rect.top - 42).clamp(8.0, viewport.height - 44.0)
        : (rect.bottom + 10).clamp(8.0, viewport.height - 44.0);
    final double badgeLeft = (rect.center.dx - 115).clamp(
      12.0,
      (viewport.width - 250).clamp(12.0, viewport.width),
    );

    return AnimatedBuilder(
      animation: _bobController,
      builder: (context, child) {
        final dy = widget.reducedMotion ? 0.0 : (_bobController.value - 0.5) * 4;
        return Positioned(
          top: badgeTop + dy,
          left: badgeLeft,
          child: IgnorePointer(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: ObsidianPalette.cobalt,
                borderRadius: BorderRadius.circular(999),
                boxShadow: const [
                  BoxShadow(
                    color: Colors.black54,
                    blurRadius: 12,
                    offset: Offset(0, 4),
                  ),
                ],
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    placeAbove
                        ? Icons.arrow_downward_rounded
                        : Icons.arrow_upward_rounded,
                    size: 13,
                    color: ObsidianPalette.primaryInk,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    tag,
                    style: const TextStyle(
                      color: ObsidianPalette.primaryInk,
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _SpotlightCutoutPainter extends CustomPainter {
  _SpotlightCutoutPainter({required this.cutout});

  final Rect? cutout;

  @override
  void paint(Canvas canvas, Size size) {
    final overlayPaint = Paint()..color = const Color(0xD609090B);
    final full = Path()..addRect(Rect.fromLTWH(0, 0, size.width, size.height));
    if (cutout == null) {
      canvas.drawPath(full, overlayPaint);
      return;
    }

    final clipped = Rect.fromLTRB(
      cutout!.left.clamp(0.0, size.width),
      cutout!.top.clamp(0.0, size.height),
      cutout!.right.clamp(0.0, size.width),
      cutout!.bottom.clamp(0.0, size.height),
    );
    final hole = Path()
      ..addRRect(RRect.fromRectAndRadius(clipped, const Radius.circular(18)));
    final masked = Path.combine(PathOperation.difference, full, hole);
    canvas.drawPath(masked, overlayPaint);
  }

  @override
  bool shouldRepaint(covariant _SpotlightCutoutPainter oldDelegate) =>
      oldDelegate.cutout != cutout;
}
