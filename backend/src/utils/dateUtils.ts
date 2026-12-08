const ID_WEEKDAYS: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu'
};

const ID_MONTHS = [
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
  'Desember'
];

export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidLocalDate(dateStr: string): boolean {
  if (!ISO_DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function getTodayLocalDate(timezone = 'Asia/Jakarta', now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to Asia/Jakarta (+07:00) if invalid timezone string supplied
  }
  const jkt = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return jkt.toISOString().slice(0, 10);
}

export function getLocalHour(timezone = 'Asia/Jakarta', now: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      hour12: false
    }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '8');
    return Number.isNaN(h) ? 8 : h % 24;
  } catch {
    return 8;
  }
}

export function getIndonesianGreeting(timezone = 'Asia/Jakarta', now: Date = new Date()): string {
  const hour = getLocalHour(timezone, now);
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

/**
 * Returns ISO weekday 1 (Senin) .. 7 (Minggu) without timezone shift.
 */
export function getIsoWeekday(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

export function getIndonesianDayName(dateStr: string): string {
  return ID_WEEKDAYS[getIsoWeekday(dateStr)] || 'Senin';
}

export function getIndonesianMonthName(month: number): string {
  return ID_MONTHS[month - 1] || 'Januari';
}

export function formatIndonesianDate(dateStr: string, includeDayName = true): string {
  if (!isValidLocalDate(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const core = `${d} ${getIndonesianMonthName(m)} ${y}`;
  return includeDayName ? `${getIndonesianDayName(dateStr)}, ${core}` : core;
}

export function formatShortSlashDate(dateStr: string): string {
  if (!isValidLocalDate(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y.slice(-2)}`;
}

export function getMonthDates(year: number, month: number): string[] {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const list: string[] = [];
  const mm = String(month).padStart(2, '0');
  for (let day = 1; day <= daysInMonth; day++) {
    list.push(`${year}-${mm}-${String(day).padStart(2, '0')}`);
  }
  return list;
}

export function enumerateDateRange(startDate: string, endDate: string): string[] {
  if (!isValidLocalDate(startDate) || !isValidLocalDate(endDate) || startDate > endDate) {
    return [];
  }
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const cur = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));
  const result: string[] = [];
  let guard = 0;
  while (cur <= end && guard < 800) {
    const y = cur.getUTCFullYear();
    const m = String(cur.getUTCMonth() + 1).padStart(2, '0');
    const d = String(cur.getUTCDate()).padStart(2, '0');
    result.push(`${y}-${m}-${d}`);
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard++;
  }
  return result;
}
