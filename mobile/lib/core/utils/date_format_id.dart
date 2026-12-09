const List<String> _indonesianDays = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
];

const List<String> _indonesianMonths = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

class WeekdayOption {
  const WeekdayOption({
    required this.id,
    required this.shortLabel,
    required this.fullLabel,
  });

  final int id;
  final String shortLabel;
  final String fullLabel;
}

const List<WeekdayOption> kWeekdays = [
  WeekdayOption(id: 1, shortLabel: 'Sen', fullLabel: 'Senin'),
  WeekdayOption(id: 2, shortLabel: 'Sel', fullLabel: 'Selasa'),
  WeekdayOption(id: 3, shortLabel: 'Rab', fullLabel: 'Rabu'),
  WeekdayOption(id: 4, shortLabel: 'Kam', fullLabel: 'Kamis'),
  WeekdayOption(id: 5, shortLabel: 'Jum', fullLabel: 'Jumat'),
  WeekdayOption(id: 6, shortLabel: 'Sab', fullLabel: 'Sabtu'),
  WeekdayOption(id: 7, shortLabel: 'Min', fullLabel: 'Minggu'),
];

class WorkdayPreset {
  const WorkdayPreset({required this.label, required this.days});

  final String label;
  final List<int> days;
}

const List<WorkdayPreset> kWorkdayPresets = [
  WorkdayPreset(label: 'Senin–Jumat', days: [1, 2, 3, 4, 5]),
  WorkdayPreset(label: 'Senin–Sabtu', days: [1, 2, 3, 4, 5, 6]),
  WorkdayPreset(label: 'Selasa–Sabtu', days: [2, 3, 4, 5, 6]),
];

String formatIsoDateLocal(DateTime dt) {
  final y = dt.year.toString().padLeft(4, '0');
  final m = dt.month.toString().padLeft(2, '0');
  final d = dt.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}

String getLocalIsoDate([DateTime? now]) {
  return formatIsoDateLocal(now ?? DateTime.now());
}

DateTime parseIsoDateLocal(String isoDate) {
  final parts = isoDate.split('-');
  if (parts.length != 3) {
    return DateTime.now();
  }
  final y = int.tryParse(parts[0]) ?? DateTime.now().year;
  final m = int.tryParse(parts[1]) ?? DateTime.now().month;
  final d = int.tryParse(parts[2]) ?? DateTime.now().day;
  return DateTime(y, m, d);
}

String shiftIsoDate(String isoDate, int deltaDays) {
  final dt = parseIsoDateLocal(isoDate);
  final shifted = DateTime(dt.year, dt.month, dt.day + deltaDays);
  return formatIsoDateLocal(shifted);
}

String getMonthNameId(int month) {
  if (month < 1 || month > 12) return 'Januari';
  return _indonesianMonths[month - 1];
}

String getWeekdayNameId(int isoWeekday) {
  if (isoWeekday < 1 || isoWeekday > 7) return 'Senin';
  return _indonesianDays[isoWeekday - 1];
}

/// Formats YYYY-MM-DD strictly in local calendar terms without UTC drift,
/// e.g. "Senin, 7 Desember 2026".
String formatIndonesianDate(String isoDate, {bool includeWeekday = true}) {
  if (isoDate.trim().length < 10) return isoDate;
  final dt = parseIsoDateLocal(isoDate.substring(0, 10));
  final monthName = getMonthNameId(dt.month);
  if (!includeWeekday) {
    return '${dt.day} $monthName ${dt.year}';
  }
  final dayName = getWeekdayNameId(dt.weekday);
  return '$dayName, ${dt.day} $monthName ${dt.year}';
}

/// Formats ISO timestamp or DateTime into 24-hour HH:mm local clock.
String formatTime24(String? isoTimestamp) {
  if (isoTimestamp == null || isoTimestamp.isEmpty) return '--:--';
  final parsed = DateTime.tryParse(isoTimestamp);
  if (parsed == null) return '--:--';
  final local = parsed.toLocal();
  final hh = local.hour.toString().padLeft(2, '0');
  final mm = local.minute.toString().padLeft(2, '0');
  return '$hh:$mm';
}
