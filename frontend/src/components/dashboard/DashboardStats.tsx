import { useEffect, useRef } from 'react';
import { BookCheck, CalendarClock, CheckSquare, ClipboardList } from 'lucide-react';
import { animateCardsEntrance, animateCounterOnce } from '../../lib/animations';

interface DashboardStatsProps {
  journalsThisMonth: number;
  pendingJournals: number;
  attendancePercentage: number;
  totalActivitiesRecorded: number;
}

export function DashboardStats({
  journalsThisMonth,
  pendingJournals,
  attendancePercentage,
  totalActivitiesRecorded
}: DashboardStatsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const val1Ref = useRef<HTMLParagraphElement>(null);
  const val2Ref = useRef<HTMLParagraphElement>(null);
  const val3Ref = useRef<HTMLParagraphElement>(null);
  const val4Ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      animateCardsEntrance(containerRef.current.querySelectorAll('[data-stat-card]'));
    }
  }, []);

  useEffect(() => {
    animateCounterOnce('dash-journals', val1Ref.current, journalsThisMonth);
    animateCounterOnce('dash-pending', val2Ref.current, pendingJournals);
    animateCounterOnce('dash-attendance', val3Ref.current, attendancePercentage, '%');
    animateCounterOnce('dash-activities', val4Ref.current, totalActivitiesRecorded);
  }, [journalsThisMonth, pendingJournals, attendancePercentage, totalActivitiesRecorded]);

  const cards = [
    {
      label: 'Jurnal Bulan Ini',
      sublabel: 'Total hari tercatat',
      ref: val1Ref,
      initial: `${journalsThisMonth}`,
      icon: <BookCheck className="h-4 w-4 text-zinc-600" aria-hidden="true" />,
      accentDot: 'bg-indigo-500'
    },
    {
      label: 'Belum Diselesaikan',
      sublabel: 'Draf & hari kerja tertunda',
      ref: val2Ref,
      initial: `${pendingJournals}`,
      icon: <CalendarClock className="h-4 w-4 text-zinc-600" aria-hidden="true" />,
      accentDot: 'bg-amber-500'
    },
    {
      label: 'Kehadiran Bulan Ini',
      sublabel: 'Persentase hari hadir',
      ref: val3Ref,
      initial: `${attendancePercentage}%`,
      icon: <CheckSquare className="h-4 w-4 text-zinc-600" aria-hidden="true" />,
      accentDot: 'bg-emerald-500'
    },
    {
      label: 'Kegiatan Tercatat',
      sublabel: 'Total aktivitas PKL',
      ref: val4Ref,
      initial: `${totalActivitiesRecorded}`,
      icon: <ClipboardList className="h-4 w-4 text-zinc-600" aria-hidden="true" />,
      accentDot: 'bg-zinc-900'
    }
  ];

  return (
    <div ref={containerRef} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          data-stat-card
          className="minimal-surface p-5 transition-colors hover:border-zinc-300"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${card.accentDot}`} aria-hidden="true" />
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  {card.label}
                </p>
              </div>
              <p
                ref={card.ref}
                className="mt-2.5 text-2xl font-semibold tabular-nums tracking-tight text-zinc-950"
              >
                {card.initial}
              </p>
              <p className="mt-1 text-xs text-zinc-400">{card.sublabel}</p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-100 bg-zinc-50">
              {card.icon}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
