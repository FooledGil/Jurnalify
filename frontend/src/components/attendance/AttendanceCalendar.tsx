import type { AttendanceSummaryResponse } from '../../types/models';
import { AttendanceStatusBadge } from '../common/AttendanceStatusBadge';

interface AttendanceCalendarProps {
  dailyBreakdown: AttendanceSummaryResponse['dailyBreakdown'];
}

export function AttendanceCalendar({ dailyBreakdown }: AttendanceCalendarProps) {
  return (
    <div className="minimal-surface p-5">
      <h2 className="text-base font-semibold text-white">Kalender Kehadiran Bulanan</h2>
      <p className="mt-0.5 text-xs text-zinc-400">
        Ringkasan status kehadiran berdasarkan jadwal PKL dan hari libur
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
        {dailyBreakdown.map((day) => {
          const dayNum = Number(day.date.split('-')[2]);
          return (
            <div
              key={day.date}
              className={`bento-well flex flex-col justify-between gap-2 p-2.5 ${
                !day.isEffectiveWorkday ? 'obsidian-hatch' : ''
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold tabular-nums text-zinc-100">{dayNum}</span>
                <span className="text-[11px] text-zinc-500">{day.dayName.slice(0, 3)}</span>
              </div>
              <AttendanceStatusBadge status={day.status} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
