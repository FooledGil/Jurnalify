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
      icon: <BookCheck className="h-5 w-5 text-indigo-600" aria-hidden="true" />,
      iconBg: 'bg-indigo-50'
    },
    {
      label: 'Belum Diselesaikan',
      sublabel: 'Draf & hari kerja tertunda',
      ref: val2Ref,
      initial: `${pendingJournals}`,
      icon: <CalendarClock className="h-5 w-5 text-amber-600" aria-hidden="true" />,
      iconBg: 'bg-amber-50'
    },
    {
      label: 'Kehadiran Bulan Ini',
      sublabel: 'Persentase hari hadir',
      ref: val3Ref,
      initial: `${attendancePercentage}%`,
      icon: <CheckSquare className="h-5 w-5 text-emerald-600" aria-hidden="true" />,
      iconBg: 'bg-emerald-50'
    },
    {
      label: 'Kegiatan Tercatat',
      sublabel: 'Total aktivitas PKL',
      ref: val4Ref,
      initial: `${totalActivitiesRecorded}`,
      icon: <ClipboardList className="h-5 w-5 text-blue-600" aria-hidden="true" />,
      iconBg: 'bg-blue-50'
    }
  ];

  return (
    <div ref={containerRef} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          data-stat-card
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {card.label}
              </p>
              <p
                ref={card.ref}
                className="mt-2 text-2xl font-bold tracking-tight text-slate-900"
              >
                {card.initial}
              </p>
              <p className="mt-1 text-xs text-slate-500">{card.sublabel}</p>
            </div>
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}>
              {card.icon}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
