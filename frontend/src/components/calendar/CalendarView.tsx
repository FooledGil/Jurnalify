import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Minus,
  Palmtree
} from 'lucide-react';
import type { CalendarMonthResponse, EvaluatedDayStatus } from '../../types/models';

const DAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

interface CalendarViewProps {
  calendar: CalendarMonthResponse;
  selectedDate: string | null;
  onSelectDay: (day: EvaluatedDayStatus) => void;
}

export function CalendarView({ calendar, selectedDate, onSelectDay }: CalendarViewProps) {
  const firstDayIsoWeekday = calendar.days[0]?.isoWeekday ?? 1;
  const leadingBlanks = Math.max(0, firstDayIsoWeekday - 1);

  return (
    <div className="minimal-surface p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#38D399]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Selesai
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
            <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            Draf
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-rose-400">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Belum Diisi (Lewat)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-400">
            <Minus className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
            Libur / Non-kerja
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold uppercase tracking-wide text-zinc-500">
        {DAY_HEADERS.map((h) => (
          <div key={h} className="py-2">
            {h}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1.5 sm:gap-2">
        {Array.from({ length: leadingBlanks }).map((_, i) => (
          <div
            key={`blank-${i}`}
            className="obsidian-hatch min-h-[72px] rounded-xl opacity-45 sm:min-h-[90px]"
          />
        ))}

        {calendar.days.map((day) => {
          const dayNumber = Number(day.date.split('-')[2]);
          const isSelected = selectedDate === day.date;

          let cardClass = 'border-white/[0.07] bg-[#101114] text-zinc-400';
          let icon = <Minus className="h-3.5 w-3.5 text-zinc-600" aria-hidden="true" />;
          let shortLabel = !day.isWithinPklPeriod
            ? 'Pra-PKL'
            : day.isHoliday
              ? 'Libur'
              : day.isWorkday
                ? 'Terjadwal'
                : 'Off';

          if (!day.isWithinPklPeriod && day.journalStatus === 'EMPTY') {
            cardClass = 'obsidian-hatch border-white/[0.04] text-zinc-600 opacity-75';
            icon = <Minus className="h-3.5 w-3.5 text-zinc-600" aria-hidden="true" />;
          } else if (day.visualIndicator === 'COMPLETED') {
            cardClass = 'border-[#38D399]/30 bg-[#38D399]/10 text-[#E5FAF2]';
            icon = <CheckCircle2 className="h-3.5 w-3.5 text-[#38D399]" aria-hidden="true" />;
            shortLabel = day.journalStatus === 'APPROVED' ? 'Disetujui' : 'Selesai';
          } else if (day.visualIndicator === 'DRAFT') {
            cardClass = 'border-amber-500/30 bg-amber-500/10 text-amber-100';
            icon = <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />;
            shortLabel = day.journalStatus === 'EMPTY' ? 'Hari Ini' : 'Draf';
          } else if (day.visualIndicator === 'MISSING') {
            cardClass = 'border-rose-500/30 bg-rose-500/10 text-rose-100';
            icon = <AlertCircle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />;
            shortLabel = 'Kosong';
          } else if (day.isHoliday) {
            cardClass = 'obsidian-hatch border-white/[0.07] text-zinc-400';
            icon = <Palmtree className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />;
            shortLabel = 'Libur';
          } else if (!day.isWorkday) {
            cardClass = 'obsidian-hatch border-white/[0.05] text-zinc-500';
          }

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDay(day)}
              aria-label={`${day.formattedDate} - ${shortLabel}`}
              className={`flex min-h-[72px] flex-col justify-between rounded-xl border p-2 text-left transition hover:border-white/25 sm:min-h-[90px] sm:p-2.5 ${cardClass} ${
                isSelected ? 'ring-2 ring-[#6EA1FF] ring-offset-1 ring-offset-[#151619]' : ''
              } ${day.isToday ? 'border-[#6EA1FF]/60' : ''}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold tabular-nums ${
                    day.isToday
                      ? 'bg-[#6EA1FF] text-white shadow-[0_0_10px_rgba(110,161,255,0.4)]'
                      : 'text-zinc-200'
                  }`}
                >
                  {dayNumber}
                </span>
                {icon}
              </div>

              <div className="mt-1 hidden space-y-0.5 sm:block">
                <p className="truncate text-[11px] font-semibold">{shortLabel}</p>
                {day.journalTitle ? (
                  <p className="truncate text-[10px] opacity-75">{day.journalTitle}</p>
                ) : day.holiday ? (
                  <p className="truncate text-[10px] opacity-70">{day.holiday.name}</p>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
