import React from 'react';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  CircleDashed,
  FileEdit,
  Sparkles
} from 'lucide-react';
import type { JournalStatus } from '../../types/models';

const STATUS_CONFIG: Record<
  JournalStatus,
  { label: string; classes: string; icon: React.ReactNode }
> = {
  EMPTY: {
    label: 'Belum diisi',
    classes: 'border-slate-200 bg-slate-100 text-slate-700',
    icon: <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
  },
  DRAFT: {
    label: 'Draf',
    classes: 'border-amber-200 bg-amber-50 text-amber-800',
    icon: <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
  },
  AI_GENERATED: {
    label: 'Draf AI',
    classes: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
  },
  REVIEW_REQUIRED: {
    label: 'Perlu diperiksa',
    classes: 'border-amber-300 bg-amber-100 text-amber-900',
    icon: <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
  },
  COMPLETED: {
    label: 'Selesai',
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
  },
  APPROVED: {
    label: 'Disetujui',
    classes: 'border-emerald-300 bg-emerald-100 text-emerald-900',
    icon: <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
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
