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
      icon: <BookCheck className="h-4 w-4 text-[#6EA1FF]" aria-hidden="true" />,
      accentDot: 'bg-[#6EA1FF]'
    },
    {
      label: 'Belum Diselesaikan',
      sublabel: 'Draf & hari kerja tertunda',
      ref: val2Ref,
      initial: `${pendingJournals}`,
      icon: <CalendarClock className="h-4 w-4 text-amber-400" aria-hidden="true" />,
      accentDot: 'bg-amber-400'
    },
    {
      label: 'Kehadiran Bulan Ini',
      sublabel: 'Persentase hari hadir',
      ref: val3Ref,
      initial: `${attendancePercentage}%`,
      icon: <CheckSquare className="h-4 w-4 text-[#38D399]" aria-hidden="true" />,
      accentDot: 'bg-[#38D399]'
    },
    {
      label: 'Kegiatan Tercatat',
      sublabel: 'Total aktivitas PKL',
      ref: val4Ref,
      initial: `${totalActivitiesRecorded}`,
      icon: <ClipboardList className="h-4 w-4 text-zinc-300" aria-hidden="true" />,
      accentDot: 'bg-white'
    }
  ];

  return (
    <div ref={containerRef} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          data-stat-card
          className="minimal-surface p-4 transition-colors hover:border-white/[0.15]"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${card.accentDot}`}
                  aria-hidden="true"
                />
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  {card.label}
                </p>
              </div>
              <p
                ref={card.ref}
                className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-white"
              >
                {card.initial}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">{card.sublabel}</p>
            </div>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#101114]">
              {card.icon}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
