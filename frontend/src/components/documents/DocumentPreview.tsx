import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { DocumentPreviewResponse, DocumentType } from '../../types/models';

interface DocumentPreviewProps {
  preview: DocumentPreviewResponse;
  selectedType: DocumentType;
}

export function DocumentPreview({ preview, selectedType }: DocumentPreviewProps) {
  return (
    <div className="minimal-surface space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-widest text-[#6EA1FF]">
            Preview Dokumen Resmi ({preview.template?.code || selectedType})
          </span>
          <h2 className="mt-0.5 text-base font-semibold text-white">
            {preview.template?.name} — {preview.period.periodLabel}
          </h2>
        </div>

        {preview.canGenerate ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#38D399]/30 bg-[#38D399]/10 px-3 py-1 text-xs font-semibold text-[#38D399]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Siap Diekspor
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Perlu Dilengkapi
          </span>
        )}
      </div>

      {preview.readinessErrors.length > 0 && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          <p className="font-semibold">Syarat Ekspor Belum Terpenuhi:</p>
          <ul className="mt-1 list-disc pl-4">
            {preview.readinessErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {preview.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <p className="font-semibold">Peringatan Kelengkapan Profil:</p>
          <p className="mt-0.5">{preview.warnings.join(' • ')}</p>
        </div>
      )}

      {/* Identity Summary Header */}
      <div className="bento-well grid gap-2 p-4 text-xs sm:grid-cols-2">
        <div>
          <span className="text-zinc-500">Nama Peserta:</span>{' '}
          <strong className="text-zinc-100">{preview.identity.fullName || '-'}</strong>
        </div>
        <div>
          <span className="text-zinc-500">NISN / Kelas:</span>{' '}
          <strong className="text-zinc-100">
            {preview.identity.nisn || '-'} / {preview.identity.className || '-'}
          </strong>
        </div>
        <div>
          <span className="text-zinc-500">Sekolah:</span>{' '}
          <strong className="text-zinc-100">{preview.identity.schoolName || '-'}</strong>
        </div>
        <div>
          <span className="text-zinc-500">Dunia Kerja (IDUKA):</span>{' '}
          <strong className="text-zinc-100">{preview.identity.companyName || '-'}</strong>
        </div>
        <div>
          <span className="text-zinc-500">Instruktur:</span>{' '}
          <strong className="text-zinc-100">{preview.identity.instructorName || '-'}</strong>
        </div>
        <div>
          <span className="text-zinc-500">Guru Pembimbing:</span>{' '}
          <strong className="text-zinc-100">{preview.identity.teacherName || '-'}</strong>
        </div>
      </div>

      {/* Form-specific preview sections */}
      {(selectedType === 'ATTENDANCE_FORM' || selectedType === 'COMPLETE_BUNDLE') && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
            FORM-2: Tanggal Kehadiran ({preview.attendanceDays.length} hari) — Kolom Paraf Dikosongkan untuk Tanda Tangan Fisik
          </h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {preview.attendanceDays.slice(0, 24).map((d) => (
              <span
                key={d.date}
                className="rounded-lg border border-white/[0.08] bg-[#101114] px-2.5 py-1 text-[11px] font-medium text-zinc-300"
              >
                {d.shortDate}
              </span>
            ))}
            {preview.attendanceDays.length > 24 && (
              <span className="px-2 py-1 text-[11px] text-zinc-500">
                +{preview.attendanceDays.length - 24} tanggal lainnya
              </span>
            )}
          </div>
        </div>
      )}

      {(selectedType === 'ATTENDANCE_RECAP' || selectedType === 'COMPLETE_BUNDLE') && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
            FORM-3: Rekapitulasi Kehadiran
          </h3>
          <div className="bento-well mt-2 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.07] bg-[#141519] text-zinc-400">
                <tr>
                  <th className="px-3 py-2">No.</th>
                  <th className="px-3 py-2">Uraian</th>
                  <th className="px-3 py-2">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-zinc-200">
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
                <tr className="bg-[#181A20] font-bold text-white">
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
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
            FORM-4: Jurnal Kegiatan PKL ({preview.journalRows.length} baris)
          </h3>
          {preview.journalRows.length === 0 ? (
            <p className="mt-2 text-xs italic text-zinc-500">
              Tidak ada baris jurnal pada rentang filter ini.
            </p>
          ) : (
            <div className="bento-well mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.07] bg-[#141519] text-zinc-400">
                  <tr>
                    <th className="px-3 py-2">No.</th>
                    <th className="px-3 py-2">Hari / Tanggal</th>
                    <th className="px-3 py-2">Unit Kerja / Pekerjaan</th>
                    <th className="px-3 py-2">Catatan* (Pembimbing)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-zinc-200">
                  {preview.journalRows.map((row) => {
                    const unit = (row.workUnit || '').trim();
                    const detail = (row.activityNote || '').trim();
                    const showDetail =
                      detail.length > 0 &&
                      detail !== '-' &&
                      detail.toLowerCase() !== unit.toLowerCase();
                    return (
                      <tr key={row.sequenceNumber}>
                        <td className="px-3 py-2 font-semibold">{row.sequenceNumber}</td>
                        <td className="px-3 py-2 whitespace-nowrap text-zinc-300">{row.formattedDate}</td>
                        <td className="px-3 py-2">
                          <div className="font-medium text-white">{unit || '-'}</div>
                          {showDetail && (
                            <div className="mt-1 whitespace-pre-wrap text-zinc-300">{detail}</div>
                          )}
                        </td>
                        <td className="px-3 py-2 italic text-zinc-500">
                          (Kosong — diisi pembimbing di DOCX)
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {(selectedType === 'ACTIVITY_NOTE' || selectedType === 'COMPLETE_BUNDLE') && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
            FORM-5: Catatan Kegiatan PKL ({preview.activityNotes.length} lembar)
          </h3>
          <div className="mt-2 space-y-2">
            {preview.activityNotes.map((n, idx) => (
              <div key={idx} className="bento-well p-3.5 text-xs">
                <p className="font-semibold text-white">
                  {n.activityName} ({n.formattedDate})
                </p>
                <p className="mt-1 text-zinc-300">{n.implementation}</p>
                <p className="mt-1 text-[11px] text-zinc-500">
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
