import type { AttendanceSummaryResponse } from '../../types/models';
import { AttendanceStatusBadge } from '../common/AttendanceStatusBadge';

interface AttendanceCalendarProps {
  dailyBreakdown: AttendanceSummaryResponse['dailyBreakdown'];
}

export function AttendanceCalendar({ dailyBreakdown }: AttendanceCalendarProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">Kalender Kehadiran Bulanan</h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Ringkasan status kehadiran berdasarkan jadwal PKL dan hari libur
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
        {dailyBreakdown.map((day) => {
          const dayNum = Number(day.date.split('-')[2]);
          return (
            <div
              key={day.date}
              className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">{dayNum}</span>
                <span className="text-[11px] text-slate-500">{day.dayName.slice(0, 3)}</span>
              </div>
              <AttendanceStatusBadge status={day.status} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
