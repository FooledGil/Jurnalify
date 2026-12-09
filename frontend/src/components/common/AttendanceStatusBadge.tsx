import React from 'react';
import {
  CalendarOff,
  CheckCircle2,
  Clock,
  FileWarning,
  HeartPulse,
  Palmtree,
  XCircle
} from 'lucide-react';
import type { AttendanceStatus } from '../../types/models';

const ATTENDANCE_CONFIG: Record<
  AttendanceStatus,
  { label: string; classes: string; icon: React.ReactNode }
> = {
  PRESENT: {
    label: 'Hadir',
    classes: 'border-[#38D399]/25 bg-[#38D399]/10 text-[#38D399]',
    icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
  },
  SICK: {
    label: 'Sakit',
    classes: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
    icon: <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" />
  },
  PERMITTED: {
    label: 'Izin',
    classes: 'border-[#6EA1FF]/25 bg-[#6EA1FF]/10 text-[#6EA1FF]',
    icon: <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
  },
  ABSENT: {
    label: 'Tanpa keterangan',
    classes: 'border-rose-500/25 bg-rose-500/10 text-rose-400',
    icon: <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
  },
  HOLIDAY: {
    label: 'Hari libur',
    classes: 'border-white/10 bg-[#1B1C20] text-zinc-400',
    icon: <Palmtree className="h-3.5 w-3.5" aria-hidden="true" />
  },
  NON_WORKING_DAY: {
    label: 'Bukan hari kerja',
    classes: 'border-white/[0.06] bg-[#141518] text-zinc-500',
    icon: <CalendarOff className="h-3.5 w-3.5" aria-hidden="true" />
  }
};

export function AttendanceStatusBadge({ status }: { status: AttendanceStatus | null }) {
  if (!status) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Belum dicatat</span>
      </span>
    );
  }
  const cfg = ATTENDANCE_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.classes}`}
    >
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
}
