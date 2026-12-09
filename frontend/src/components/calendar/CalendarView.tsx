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
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Selesai
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-amber-800">
            <Clock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            Draf
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-rose-800">
            <AlertCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
            Belum Diisi (Lewat)
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-slate-600">
            <Minus className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Libur / Non-kerja
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
        {DAY_HEADERS.map((h) => (
          <div key={h} className="py-2">
            {h}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1.5 sm:gap-2">
        {Array.from({ length: leadingBlanks }).map((_, i) => (
          <div key={`blank-${i}`} className="min-h-[72px] rounded-xl bg-slate-50/50 sm:min-h-[90px]" />
        ))}

        {calendar.days.map((day) => {
          const dayNumber = Number(day.date.split('-')[2]);
          const isSelected = selectedDate === day.date;

          let cardClass = 'border-zinc-200/80 bg-zinc-50/70 text-zinc-600';
          let icon = <Minus className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />;
          let shortLabel = !day.isWithinPklPeriod
            ? 'Pra-PKL'
            : day.isHoliday
              ? 'Libur'
              : day.isWorkday
                ? 'Terjadwal'
                : 'Off';

          if (!day.isWithinPklPeriod && day.journalStatus === 'EMPTY') {
            cardClass = 'border-zinc-100 bg-zinc-50/40 text-zinc-400 opacity-75';
            icon = <Minus className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />;
          } else if (day.visualIndicator === 'COMPLETED') {
            cardClass = 'border-emerald-200 bg-emerald-50/70 text-emerald-950';
            icon = <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />;
            shortLabel = day.journalStatus === 'APPROVED' ? 'Disetujui' : 'Selesai';
          } else if (day.visualIndicator === 'DRAFT') {
            cardClass = 'border-amber-200 bg-amber-50/70 text-amber-950';
            icon = <Clock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />;
            shortLabel = day.journalStatus === 'EMPTY' ? 'Hari Ini' : 'Draf';
          } else if (day.visualIndicator === 'MISSING') {
            cardClass = 'border-rose-200 bg-rose-50/70 text-rose-950';
            icon = <AlertCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />;
            shortLabel = 'Kosong';
          } else if (day.isHoliday) {
            cardClass = 'border-zinc-200 bg-zinc-100/80 text-zinc-700';
            icon = <Palmtree className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />;
            shortLabel = 'Libur';
          }

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDay(day)}
              aria-label={`${day.formattedDate} - ${shortLabel}`}
              className={`flex min-h-[72px] flex-col justify-between rounded-xl border p-2 text-left transition hover:shadow-sm sm:min-h-[90px] sm:p-2.5 ${cardClass} ${
                isSelected ? 'ring-2 ring-indigo-600 ring-offset-1' : ''
              } ${day.isToday ? 'border-indigo-400' : ''}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    day.isToday ? 'bg-indigo-600 text-white' : 'text-slate-800'
                  }`}
                >
                  {dayNumber}
                </span>
                {icon}
              </div>

              <div className="mt-1 hidden space-y-0.5 sm:block">
                <p className="truncate text-[11px] font-semibold">{shortLabel}</p>
                {day.journalTitle ? (
                  <p className="truncate text-[10px] opacity-80">{day.journalTitle}</p>
                ) : day.holiday ? (
                  <p className="truncate text-[10px] opacity-75">{day.holiday.name}</p>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
