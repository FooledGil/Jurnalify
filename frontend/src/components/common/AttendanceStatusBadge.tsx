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
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
  },
  SICK: {
    label: 'Sakit',
    classes: 'border-amber-200 bg-amber-50 text-amber-800',
    icon: <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" />
  },
  PERMITTED: {
    label: 'Izin',
    classes: 'border-blue-200 bg-blue-50 text-blue-800',
    icon: <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
  },
  ABSENT: {
    label: 'Tanpa keterangan',
    classes: 'border-rose-200 bg-rose-50 text-rose-800',
    icon: <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
  },
  HOLIDAY: {
    label: 'Hari libur',
    classes: 'border-slate-200 bg-slate-100 text-slate-700',
    icon: <Palmtree className="h-3.5 w-3.5" aria-hidden="true" />
  },
  NON_WORKING_DAY: {
    label: 'Bukan hari kerja',
    classes: 'border-slate-200 bg-slate-50 text-slate-500',
    icon: <CalendarOff className="h-3.5 w-3.5" aria-hidden="true" />
  }
};

export function AttendanceStatusBadge({ status }: { status: AttendanceStatus | null }) {
  if (!status) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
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
