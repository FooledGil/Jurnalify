import { Edit2 } from 'lucide-react';
import type { AttendanceStatus, AttendanceSummaryResponse, Role } from '../../types/models';
import { AttendanceStatusBadge } from '../common/AttendanceStatusBadge';

interface AttendanceTableProps {
  rows: AttendanceSummaryResponse['dailyBreakdown'];
  userRole: Role;
  onRequestCorrection?: (date: string) => void;
  onSupervisorEdit?: (row: {
    date: string;
    attendanceId: string | null;
    status: AttendanceStatus | null;
    notes: string | null;
  }) => void;
}

export function AttendanceTable({
  rows,
  userRole,
  onRequestCorrection,
  onSupervisorEdit
}: AttendanceTableProps) {
  const isSupervisor = userRole === 'INSTRUCTOR' || userRole === 'TEACHER' || userRole === 'ADMIN';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">Daftar Kehadiran Harian</h2>
      </div>

      {/* Mobile card view */}
      <div className="divide-y divide-slate-100 md:hidden">
        {rows.map((row) => (
          <div key={row.date} className="space-y-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">{row.formattedDate}</p>
              <AttendanceStatusBadge status={row.status} />
            </div>
            {(row.holidayName || row.notes) && (
              <p className="text-xs text-slate-600">{row.holidayName || row.notes}</p>
            )}
            <div className="flex justify-end">
              {userRole === 'STUDENT' && row.isEffectiveWorkday && onRequestCorrection && (
                <button
                  type="button"
                  onClick={() => onRequestCorrection(row.date)}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Ajukan Koreksi
                </button>
              )}
              {isSupervisor && onSupervisorEdit && (
                <button
                  type="button"
                  onClick={() =>
                    onSupervisorEdit({
                      date: row.date,
                      attendanceId: row.attendanceId,
                      status: row.status,
                      notes: row.notes
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Ubah Status
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3 font-semibold">Hari / Tanggal</th>
              <th className="px-5 py-3 font-semibold">Jadwal Kerja</th>
              <th className="px-5 py-3 font-semibold">Status Kehadiran</th>
              <th className="px-5 py-3 font-semibold">Keterangan</th>
              <th className="px-5 py-3 text-right font-semibold">Tindakan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.date} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 font-medium text-slate-900">{row.formattedDate}</td>
                <td className="px-5 py-3 text-xs text-slate-600">
                  {row.isHoliday
                    ? `Libur: ${row.holidayName}`
                    : row.isEffectiveWorkday
                      ? 'Hari Kerja PKL'
                      : 'Bukan Hari Kerja'}
                </td>
                <td className="px-5 py-3">
                  <AttendanceStatusBadge status={row.status} />
                </td>
                <td className="px-5 py-3 text-xs text-slate-600">{row.notes || '-'}</td>
                <td className="px-5 py-3 text-right">
                  {userRole === 'STUDENT' && row.isEffectiveWorkday && onRequestCorrection && (
                    <button
                      type="button"
                      onClick={() => onRequestCorrection(row.date)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                    >
                      Ajukan Koreksi
                    </button>
                  )}
                  {isSupervisor && onSupervisorEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        onSupervisorEdit({
                          date: row.date,
                          attendanceId: row.attendanceId,
                          status: row.status,
                          notes: row.notes
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-600 hover:text-white"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      Ubah Status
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
