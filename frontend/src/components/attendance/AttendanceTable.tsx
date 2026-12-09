import { Edit2 } from 'lucide-react';
import type { AttendanceStatus, AttendanceSummaryResponse, Role } from '../../types/models';
import { AttendanceStatusBadge } from '../common/AttendanceStatusBadge';

interface AttendanceTableProps {
  rows: AttendanceSummaryResponse['dailyBreakdown'];
  userRole?: Role;
  onEditStatus?: (row: {
    date: string;
    attendanceId: string | null;
    status: AttendanceStatus | null;
    notes: string | null;
  }) => void;
}

export function AttendanceTable({ rows, onEditStatus }: AttendanceTableProps) {
  return (
    <div className="minimal-surface overflow-hidden">
      <div className="border-b border-white/[0.07] px-5 py-4">
        <h2 className="text-base font-semibold text-white">Daftar Kehadiran Harian</h2>
      </div>

      {/* Mobile card view */}
      <div className="divide-y divide-white/[0.06] md:hidden">
        {rows.map((row) => (
          <div key={row.date} className="space-y-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-zinc-100">{row.formattedDate}</p>
              <AttendanceStatusBadge status={row.status} />
            </div>
            {(row.holidayName || row.notes) && (
              <p className="text-xs text-zinc-400">{row.holidayName || row.notes}</p>
            )}
            {row.isEffectiveWorkday && onEditStatus && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onEditStatus({
                      date: row.date,
                      attendanceId: row.attendanceId,
                      status: row.status,
                      notes: row.notes
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#6EA1FF] hover:text-blue-300"
                >
                  <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ubah Status</span>
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/[0.07] bg-[#101114] text-xs uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-5 py-3 font-semibold">Hari / Tanggal</th>
              <th className="px-5 py-3 font-semibold">Jadwal Kerja</th>
              <th className="px-5 py-3 font-semibold">Status Kehadiran</th>
              <th className="px-5 py-3 font-semibold">Keterangan</th>
              <th className="px-5 py-3 text-right font-semibold">Tindakan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {rows.map((row) => (
              <tr key={row.date} className="transition hover:bg-white/[0.025]">
                <td className="px-5 py-3 font-medium text-zinc-100">{row.formattedDate}</td>
                <td className="px-5 py-3 text-xs text-zinc-400">
                  {row.isHoliday
                    ? `Libur: ${row.holidayName}`
                    : row.isEffectiveWorkday
                      ? 'Hari Kerja PKL'
                      : 'Bukan Hari Kerja'}
                </td>
                <td className="px-5 py-3">
                  <AttendanceStatusBadge status={row.status} />
                </td>
                <td className="px-5 py-3 text-xs text-zinc-400">{row.notes || '-'}</td>
                <td className="px-5 py-3 text-right">
                  {row.isEffectiveWorkday && onEditStatus && (
                    <button
                      type="button"
                      onClick={() =>
                        onEditStatus({
                          date: row.date,
                          attendanceId: row.attendanceId,
                          status: row.status,
                          notes: row.notes
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#1B1C20] px-3 py-1 text-xs font-medium text-zinc-200 transition hover:bg-white hover:text-zinc-950"
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ubah Status</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
