import React from 'react';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  CircleDashed,
  FileEdit
} from 'lucide-react';
import type { JournalStatus } from '../../types/models';

const STATUS_CONFIG: Record<
  JournalStatus,
  { label: string; classes: string; icon: React.ReactNode }
> = {
  EMPTY: {
    label: 'Belum diisi',
    classes: 'border-white/10 bg-[#1B1C20] text-zinc-400',
    icon: <CircleDashed className="h-3 w-3 text-zinc-500" aria-hidden="true" />
  },
  DRAFT: {
    label: 'Draf',
    classes: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
    icon: <FileEdit className="h-3 w-3 text-amber-400" aria-hidden="true" />
  },
  AI_GENERATED: {
    label: 'Draf',
    classes: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
    icon: <FileEdit className="h-3 w-3 text-amber-400" aria-hidden="true" />
  },
  REVIEW_REQUIRED: {
    label: 'Perlu diperiksa',
    classes: 'border-amber-500/35 bg-amber-500/15 text-amber-200',
    icon: <AlertCircle className="h-3 w-3 text-amber-400" aria-hidden="true" />
  },
  COMPLETED: {
    label: 'Selesai',
    classes: 'border-[#38D399]/25 bg-[#38D399]/10 text-[#38D399]',
    icon: <CheckCircle2 className="h-3 w-3 text-[#38D399]" aria-hidden="true" />
  },
  APPROVED: {
    label: 'Disetujui',
    classes: 'border-[#6EA1FF]/30 bg-[#6EA1FF]/15 text-[#6EA1FF]',
    icon: <BadgeCheck className="h-3 w-3 text-[#6EA1FF]" aria-hidden="true" />
  }
};

export function JournalStatusBadge({ status }: { status: JournalStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.EMPTY;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.classes}`}
    >
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
}
