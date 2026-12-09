import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../core/network/api_client.dart';
import '../core/theme/obsidian_theme.dart';

class MinimalSurface extends StatelessWidget {
  const MinimalSurface({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(20),
    this.borderRadius = 22,
    this.borderColor = ObsidianPalette.border,
    this.backgroundColor = ObsidianPalette.surface,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double borderRadius;
  final Color borderColor;
  final Color backgroundColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(borderRadius),
        border: Border.all(color: borderColor, width: 1),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

class BentoWell extends StatelessWidget {
  const BentoWell({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(14),
    this.borderRadius = 16,
    this.borderColor = ObsidianPalette.borderWell,
    this.hatched = false,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double borderRadius;
  final Color borderColor;
  final bool hatched;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: hatched ? ObsidianPalette.hatchBase : ObsidianPalette.well,
        borderRadius: BorderRadius.circular(borderRadius),
        border: Border.all(color: borderColor, width: 1),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: CustomPaint(
          painter: hatched ? const DiagonalHatchPainter() : null,
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
  }
}

/// Renders Outcrowd-style diagonal obsidian hatch stripes (-45deg).
class DiagonalHatchPainter extends CustomPainter {
  const DiagonalHatchPainter({
    this.stripeColor = const Color(0x0BFFFFFF),
    this.spacing = 7.0,
    this.strokeWidth = 1.8,
  });

  final Color stripeColor;
  final double spacing;
  final double strokeWidth;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = stripeColor
      ..strokeWidth = strokeWidth
      ..style = PaintingStyle.stroke;

    final maxDim = math.max(size.width, size.height) * 2;
    for (double x = -maxDim; x < maxDim; x += spacing) {
      canvas.drawLine(
        Offset(x, size.height + 10),
        Offset(x + size.height + 20, -10),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant DiagonalHatchPainter oldDelegate) =>
      oldDelegate.stripeColor != stripeColor ||
      oldDelegate.spacing != spacing ||
      oldDelegate.strokeWidth != strokeWidth;
}

class StatusPill extends StatelessWidget {
  const StatusPill({
    super.key,
    required this.label,
    required this.color,
    this.icon,
    this.showDot = true,
  });

  final String label;
  final Color color;
  final IconData? icon;
  final bool showDot;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: color),
            const SizedBox(width: 5),
          ] else if (showDot) ...[
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            ),
            const SizedBox(width: 6),
          ],
          Text(
            label,
            style: TextStyle(
              color: color,
              fontSize: 11,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}

class JournalStatusBadge extends StatelessWidget {
  const JournalStatusBadge({super.key, required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    switch (status) {
      case 'APPROVED':
        return const StatusPill(
          label: 'Disetujui',
          color: ObsidianPalette.emerald,
          icon: Icons.verified_rounded,
        );
      case 'COMPLETED':
        return const StatusPill(
          label: 'Selesai',
          color: ObsidianPalette.emerald,
          icon: Icons.check_circle_outline_rounded,
        );
      case 'REVIEW_REQUIRED':
        return const StatusPill(
          label: 'Perlu Diperiksa',
          color: ObsidianPalette.amber,
          icon: Icons.rate_review_outlined,
        );
      case 'DRAFT':
      case 'AI_GENERATED':
        return const StatusPill(
          label: 'Draf',
          color: ObsidianPalette.amber,
          icon: Icons.edit_note_rounded,
        );
      default:
        return const StatusPill(
          label: 'Belum Diisi',
          color: ObsidianPalette.textSecondary,
          icon: Icons.radio_button_unchecked_rounded,
        );
    }
  }
}

class AttendanceStatusBadge extends StatelessWidget {
  const AttendanceStatusBadge({super.key, this.status});

  final String? status;

  @override
  Widget build(BuildContext context) {
    switch (status) {
      case 'PRESENT':
        return const StatusPill(
          label: 'Hadir',
          color: ObsidianPalette.emerald,
          icon: Icons.check_circle_outline_rounded,
        );
      case 'SICK':
        return const StatusPill(
          label: 'Sakit',
          color: ObsidianPalette.amber,
          icon: Icons.healing_outlined,
        );
      case 'PERMITTED':
        return const StatusPill(
          label: 'Izin',
          color: ObsidianPalette.cobalt,
          icon: Icons.assignment_turned_in_outlined,
        );
      case 'ABSENT':
        return const StatusPill(
          label: 'Tanpa Keterangan',
          color: ObsidianPalette.rose,
          icon: Icons.cancel_outlined,
        );
      case 'HOLIDAY':
        return const StatusPill(
          label: 'Hari Libur',
          color: ObsidianPalette.amber,
          icon: Icons.celebration_outlined,
        );
      case 'NON_WORKDAY':
        return const StatusPill(
          label: 'Bukan Hari Kerja',
          color: ObsidianPalette.textMuted,
          icon: Icons.weekend_outlined,
        );
      default:
        return const StatusPill(
          label: 'Belum Dicatat',
          color: ObsidianPalette.textSecondary,
        );
    }
  }
}

class ScoreTicksMeter extends StatelessWidget {
  const ScoreTicksMeter({
    super.key,
    required this.percentage,
    required this.isComplete,
    this.totalTicks = 22,
  });

  final int percentage;
  final bool isComplete;
  final int totalTicks;

  @override
  Widget build(BuildContext context) {
    final activeTicks =
        ((percentage.clamp(0, 100) / 100.0) * totalTicks).round();
    final activeColor =
        isComplete ? ObsidianPalette.emerald : ObsidianPalette.amber;

    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: List.generate(totalTicks, (idx) {
        final filled = idx < activeTicks;
        return Expanded(
          child: Container(
            margin: const EdgeInsets.symmetric(horizontal: 1.5),
            height: 14,
            decoration: BoxDecoration(
              color: filled ? activeColor : const Color(0x14FFFFFF),
              borderRadius: BorderRadius.circular(99),
            ),
          ),
        );
      }),
    );
  }
}

class LoadingStateWidget extends StatelessWidget {
  const LoadingStateWidget({
    super.key,
    this.message = 'Memuat data...',
    this.compact = false,
  });

  final String message;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.symmetric(vertical: compact ? 20 : 48),
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(
              width: 28,
              height: 28,
              child: CircularProgressIndicator(
                strokeWidth: 2.5,
                color: ObsidianPalette.cobalt,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              message,
              style: const TextStyle(
                color: ObsidianPalette.textSecondary,
                fontSize: 13,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class ErrorStateWidget extends StatelessWidget {
  const ErrorStateWidget({
    super.key,
    required this.message,
    this.onRetry,
  });

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return MinimalSurface(
      borderColor: ObsidianPalette.rose.withValues(alpha: 0.3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(
            Icons.error_outline_rounded,
            color: ObsidianPalette.rose,
            size: 22,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Gagal Memuat Data',
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                    color: ObsidianPalette.textPrimary,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  message,
                  style: const TextStyle(
                    fontSize: 12,
                    color: ObsidianPalette.textSecondary,
                  ),
                ),
                if (onRetry != null) ...[
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: onRetry,
                    icon: const Icon(Icons.refresh_rounded, size: 16),
                    label: const Text('Coba Lagi'),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class EmptyStateWidget extends StatelessWidget {
  const EmptyStateWidget({
    super.key,
    required this.title,
    required this.description,
    this.icon = Icons.inbox_outlined,
    this.action,
  });

  final String title;
  final String description;
  final IconData icon;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return MinimalSurface(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 36),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: ObsidianPalette.well,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: ObsidianPalette.border),
            ),
            child: Icon(icon, color: ObsidianPalette.textSecondary, size: 22),
          ),
          const SizedBox(height: 14),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontWeight: FontWeight.w600,
              fontSize: 15,
              color: ObsidianPalette.textPrimary,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            description,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 12,
              color: ObsidianPalette.textSecondary,
              height: 1.5,
            ),
          ),
          if (action != null) ...[
            const SizedBox(height: 16),
            action!,
          ],
        ],
      ),
    );
  }
}

Future<bool> showObsidianConfirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  String confirmLabel = 'Lanjutkan',
  String cancelLabel = 'Batal',
  bool destructive = false,
}) async {
  final res = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(
        title,
        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
      ),
      content: Text(
        message,
        style: const TextStyle(
          fontSize: 13,
          color: ObsidianPalette.textSecondary,
          height: 1.5,
        ),
      ),
      actions: [
        OutlinedButton(
          onPressed: () => Navigator.of(ctx).pop(false),
          child: Text(cancelLabel),
        ),
        ElevatedButton(
          style: destructive
              ? ElevatedButton.styleFrom(
                  backgroundColor: ObsidianPalette.rose,
                  foregroundColor: Colors.white,
                )
              : null,
          onPressed: () => Navigator.of(ctx).pop(true),
          child: Text(confirmLabel),
        ),
      ],
    ),
  );
  return res == true;
}

class ObsidianAttachmentThumb extends StatelessWidget {
  const ObsidianAttachmentThumb({
    super.key,
    required this.attachmentId,
    this.fileUrl,
    this.width = 88,
    this.height = 88,
  });

  final String attachmentId;
  final String? fileUrl;
  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    final resolved = ApiClient.instance.resolveAssetUrl(
      fileUrl?.isNotEmpty == true
          ? fileUrl
          : '/api/v1/attachments/$attachmentId/file',
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: Image.network(
        resolved,
        width: width,
        height: height,
        fit: BoxFit.cover,
        headers: ApiClient.instance.authHeaders,
        errorBuilder: (_, __, ___) => Container(
          width: width,
          height: height,
          color: ObsidianPalette.well,
          child: const Icon(
            Icons.broken_image_outlined,
            color: ObsidianPalette.textMuted,
          ),
        ),
      ),
    );
  }
}
