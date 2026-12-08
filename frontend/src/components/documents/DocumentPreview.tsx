import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { DocumentPreviewResponse, DocumentType } from '../../types/models';

interface DocumentPreviewProps {
  preview: DocumentPreviewResponse;
  selectedType: DocumentType;
}

export function DocumentPreview({ preview, selectedType }: DocumentPreviewProps) {
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wide text-indigo-600">
            Preview Dokumen Resmi ({preview.template?.code || selectedType})
          </span>
          <h2 className="text-base font-bold text-slate-900">
            {preview.template?.name} — {preview.period.periodLabel}
          </h2>
        </div>

        {preview.canGenerate ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Siap Diekspor
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Perlu Dilengkapi
          </span>
        )}
      </div>

      {preview.readinessErrors.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
          <p className="font-semibold">Syarat Ekspor Belum Terpenuhi:</p>
          <ul className="mt-1 list-disc pl-4">
            {preview.readinessErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {preview.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <p className="font-semibold">Peringatan Kelengkapan Profil:</p>
          <p className="mt-0.5">{preview.warnings.join(' • ')}</p>
        </div>
      )}

      {/* Identity Summary Header */}
      <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
        <div>
          <span className="text-slate-500">Nama Peserta:</span>{' '}
          <strong className="text-slate-900">{preview.identity.fullName || '-'}</strong>
        </div>
        <div>
          <span className="text-slate-500">NISN / Kelas:</span>{' '}
          <strong className="text-slate-900">
            {preview.identity.nisn || '-'} / {preview.identity.className || '-'}
          </strong>
        </div>
        <div>
          <span className="text-slate-500">Sekolah:</span>{' '}
          <strong className="text-slate-900">{preview.identity.schoolName || '-'}</strong>
        </div>
        <div>
          <span className="text-slate-500">Dunia Kerja (IDUKA):</span>{' '}
          <strong className="text-slate-900">{preview.identity.companyName || '-'}</strong>
        </div>
        <div>
          <span className="text-slate-500">Instruktur:</span>{' '}
          <strong className="text-slate-900">{preview.identity.instructorName || '-'}</strong>
        </div>
        <div>
          <span className="text-slate-500">Guru Pembimbing:</span>{' '}
          <strong className="text-slate-900">{preview.identity.teacherName || '-'}</strong>
        </div>
      </div>

      {/* Form-specific preview sections */}
      {(selectedType === 'ATTENDANCE_FORM' || selectedType === 'COMPLETE_BUNDLE') && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
            FORM-2: Tanggal Kehadiran ({preview.attendanceDays.length} hari) — Kolom Paraf Dikosongkan untuk Tanda Tangan Fisik
          </h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {preview.attendanceDays.slice(0, 24).map((d) => (
              <span
                key={d.date}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700"
              >
                {d.shortDate}
              </span>
            ))}
            {preview.attendanceDays.length > 24 && (
              <span className="px-2 py-1 text-[11px] text-slate-500">
                +{preview.attendanceDays.length - 24} tanggal lainnya
              </span>
            )}
          </div>
        </div>
      )}

      {(selectedType === 'ATTENDANCE_RECAP' || selectedType === 'COMPLETE_BUNDLE') && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
            FORM-3: Rekapitulasi Kehadiran
          </h3>
          <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">No.</th>
                  <th className="px-3 py-2">Uraian</th>
                  <th className="px-3 py-2">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2">1</td>
                  <td className="px-3 py-2">Hadir</td>
                  <td className="px-3 py-2 font-semibold">{preview.attendanceRecap.present} hari kerja</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">2</td>
                  <td className="px-3 py-2">Sakit</td>
                  <td className="px-3 py-2 font-semibold">{preview.attendanceRecap.sick} hari kerja</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">3</td>
                  <td className="px-3 py-2">Izin Tertulis</td>
                  <td className="px-3 py-2 font-semibold">{preview.attendanceRecap.permitted} hari kerja</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">4</td>
                  <td className="px-3 py-2">Tanpa Keterangan</td>
                  <td className="px-3 py-2 font-semibold">{preview.attendanceRecap.absent} hari kerja</td>
                </tr>
                <tr className="bg-slate-50 font-bold">
                  <td className="px-3 py-2" colSpan={2}>
                    JUMLAH HARI KERJA
                  </td>
                  <td className="px-3 py-2">{preview.attendanceRecap.totalWorkdays} hari kerja</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(selectedType === 'DAILY_JOURNAL' || selectedType === 'COMPLETE_BUNDLE') && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
            FORM-4: Jurnal Kegiatan PKL ({preview.journalRows.length} baris)
          </h3>
          {preview.journalRows.length === 0 ? (
            <p className="mt-2 text-xs italic text-slate-500">
              Tidak ada baris jurnal pada rentang filter ini.
            </p>
          ) : (
            <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">No.</th>
                    <th className="px-3 py-2">Hari / Tanggal</th>
                    <th className="px-3 py-2">Unit Kerja / Pekerjaan</th>
                    <th className="px-3 py-2">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.journalRows.map((row) => (
                    <tr key={row.sequenceNumber}>
                      <td className="px-3 py-2 font-semibold">{row.sequenceNumber}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{row.formattedDate}</td>
                      <td className="px-3 py-2 font-medium">{row.workUnit}</td>
                      <td className="px-3 py-2 whitespace-pre-wrap">{row.activityNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {(selectedType === 'ACTIVITY_NOTE' || selectedType === 'COMPLETE_BUNDLE') && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
            FORM-5: Catatan Kegiatan PKL ({preview.activityNotes.length} lembar)
          </h3>
          <div className="mt-2 space-y-2">
            {preview.activityNotes.map((n, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="font-bold text-slate-900">
                  {n.activityName} ({n.formattedDate})
                </p>
                <p className="mt-1 text-slate-600">{n.implementation}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Foto terlampir: {n.photoCount} • Catatan Instruktur:{' '}
                  {n.instructorNote || 'Belum diisi'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
