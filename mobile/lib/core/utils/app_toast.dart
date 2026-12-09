import 'package:flutter/material.dart';
import '../theme/obsidian_theme.dart';

class AppToast {
  AppToast._();

  static void show(
    BuildContext context,
    String message, {
    Color accentColor = ObsidianPalette.cobalt,
    IconData icon = Icons.info_outline_rounded,
  }) {
    final messenger = ScaffoldMessenger.maybeOf(context);
    if (messenger == null) return;
    messenger.hideCurrentSnackBar();
    messenger.showSnackBar(
      SnackBar(
        duration: const Duration(seconds: 3),
        content: Row(
          children: [
            Icon(icon, color: accentColor, size: 18),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                message,
                style: const TextStyle(
                  color: ObsidianPalette.textPrimary,
                  fontSize: 13,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  static void success(BuildContext context, String message) {
    show(
      context,
      message,
      accentColor: ObsidianPalette.emerald,
      icon: Icons.check_circle_outline_rounded,
    );
  }

  static void error(BuildContext context, String message) {
    show(
      context,
      message,
      accentColor: ObsidianPalette.rose,
      icon: Icons.error_outline_rounded,
    );
  }

  static void info(BuildContext context, String message) {
    show(
      context,
      message,
      accentColor: ObsidianPalette.cobalt,
      icon: Icons.info_outline_rounded,
    );
  }
}
