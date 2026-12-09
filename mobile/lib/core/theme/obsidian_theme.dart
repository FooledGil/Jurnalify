import 'package:flutter/material.dart';

/// Design tokens matching Jurnal PKL Smart Matte Obsidian Bento UI (v1.3.0).
class ObsidianPalette {
  ObsidianPalette._();

  static const Color canvas = Color(0xFF0C0D0F);
  static const Color surface = Color(0xFF151619);
  static const Color surfaceHover = Color(0xFF1A1C21);
  static const Color well = Color(0xFF101114);
  static const Color graphite = Color(0xFF1B1C20);
  static const Color hatchBase = Color(0xFF131418);

  static const Color border = Color(0x14FFFFFF); // 8% white
  static const Color borderStrong = Color(0x26FFFFFF); // 15% white
  static const Color borderWell = Color(0x0EFFFFFF); // ~5.5% white

  static const Color textPrimary = Color(0xFFF4F4F5);
  static const Color textSecondary = Color(0xFFA1A1AA);
  static const Color textMuted = Color(0xFF71717A);

  static const Color primaryWhite = Color(0xFFFFFFFF);
  static const Color primaryInk = Color(0xFF09090B);

  static const Color cobalt = Color(0xFF6EA1FF);
  static const Color cobaltDeep = Color(0xFF4A7CE0);
  static const Color emerald = Color(0xFF38D399);
  static const Color amber = Color(0xFFF59E0B);
  static const Color rose = Color(0xFFFB7185);
}

ThemeData buildObsidianTheme() {
  const colorScheme = ColorScheme.dark(
    brightness: Brightness.dark,
    primary: ObsidianPalette.cobalt,
    onPrimary: ObsidianPalette.primaryInk,
    secondary: ObsidianPalette.emerald,
    onSecondary: ObsidianPalette.primaryInk,
    surface: ObsidianPalette.surface,
    onSurface: ObsidianPalette.textPrimary,
    error: ObsidianPalette.rose,
    onError: Colors.white,
    outline: ObsidianPalette.border,
  );

  final baseText = ThemeData.dark(useMaterial3: true).textTheme.apply(
        bodyColor: ObsidianPalette.textPrimary,
        displayColor: ObsidianPalette.textPrimary,
      );

  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    colorScheme: colorScheme,
    scaffoldBackgroundColor: ObsidianPalette.canvas,
    canvasColor: ObsidianPalette.canvas,
    cardColor: ObsidianPalette.surface,
    dividerColor: ObsidianPalette.border,
    textTheme: baseText.copyWith(
      headlineSmall: baseText.headlineSmall?.copyWith(
        fontWeight: FontWeight.w600,
        letterSpacing: -0.4,
      ),
      titleLarge: baseText.titleLarge?.copyWith(
        fontWeight: FontWeight.w600,
        letterSpacing: -0.3,
      ),
      titleMedium: baseText.titleMedium?.copyWith(
        fontWeight: FontWeight.w600,
        letterSpacing: -0.2,
      ),
      bodyMedium: baseText.bodyMedium?.copyWith(
        color: ObsidianPalette.textPrimary,
      ),
      bodySmall: baseText.bodySmall?.copyWith(
        color: ObsidianPalette.textSecondary,
      ),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: ObsidianPalette.canvas,
      foregroundColor: ObsidianPalette.textPrimary,
      elevation: 0,
      surfaceTintColor: Colors.transparent,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: ObsidianPalette.well,
      hintStyle: const TextStyle(
        color: ObsidianPalette.textMuted,
        fontSize: 13,
      ),
      labelStyle: const TextStyle(
        color: ObsidianPalette.textSecondary,
        fontSize: 12,
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: ObsidianPalette.borderStrong),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: ObsidianPalette.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: ObsidianPalette.cobalt, width: 1.5),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: ObsidianPalette.rose),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: ObsidianPalette.rose, width: 1.5),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: ObsidianPalette.primaryWhite,
        foregroundColor: ObsidianPalette.primaryInk,
        elevation: 0,
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
        shape: const StadiumBorder(),
        textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        backgroundColor: ObsidianPalette.graphite,
        foregroundColor: ObsidianPalette.textPrimary,
        side: const BorderSide(color: ObsidianPalette.borderStrong),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        shape: const StadiumBorder(),
        textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: ObsidianPalette.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(22),
        side: const BorderSide(color: ObsidianPalette.borderStrong),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: ObsidianPalette.graphite,
      contentTextStyle: const TextStyle(color: ObsidianPalette.textPrimary),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: ObsidianPalette.borderStrong),
      ),
      behavior: SnackBarBehavior.floating,
    ),
    dropdownMenuTheme: const DropdownMenuThemeData(
      menuStyle: MenuStyle(
        backgroundColor: WidgetStatePropertyAll(ObsidianPalette.surface),
      ),
    ),
  );
}
