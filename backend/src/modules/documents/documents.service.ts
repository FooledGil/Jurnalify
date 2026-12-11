import crypto from 'crypto';
import {
  DocumentFormat,
  DocumentJobStatus,
  DocumentType,
  JournalStatus,
  Prisma
} from '@prisma/client';
import { getPrisma } from '../../config/database';
import {
  AuthenticatedUser,
  resolveAuthorizedStudentProfile,
  StudentProfileWithSchedule
} from '../../utils/accessControl';
import { AppError } from '../../utils/AppError';
import { recordAuditLog } from '../../utils/audit';
import {
  formatIndonesianDate,
  formatShortSlashDate,
  getIndonesianDayName,
  getIndonesianMonthName,
  getMonthDates,
  getTodayLocalDate
} from '../../utils/dateUtils';
import { storageAdapter } from '../attachments/storage.adapter';
import { getAttendanceSummary } from '../attendance/attendance.service';
import { DocumentFiltersInput } from './documents.schema';
import {
  buildOfficialDocx,
  DocxActivityNoteData,
  DocxAttendanceFormDay,
  DocxJournalRowData,
  DocxPhotoAttachment
} from './docx/docxBuilder';
import { convertDocxBufferToPdf } from './pdfConverter';

const DOCUMENT_TEMPLATES_CATALOG = [
  {
    type: DocumentType.IDENTITY,
    code: 'FORM-1',
    name: 'Identitas Dunia Kerja & Peserta PKL',
    description: 'Sampul dan Form-1 berisi identitas dunia kerja, pembimbing, sekolah, dan biodata peserta PKL.',
    formats: [DocumentFormat.DOCX, DocumentFormat.PDF]
  },
  {
    type: DocumentType.ATTENDANCE_FORM,
    code: 'FORM-2',
    name: 'Form Kehadiran Peserta PKL',
    description: 'Lembar daftar hadir harian PKL dengan kolom tanggal otomatis dan kolom paraf instruktur.',
    formats: [DocumentFormat.DOCX, DocumentFormat.PDF]
  },
  {
    type: DocumentType.ATTENDANCE_RECAP,
    code: 'FORM-3',
    name: 'Rekapitulasi Kehadiran Peserta PKL',
    description: 'Rekap jumlah Hadir, Sakit, Izin Tertulis, Tanpa Keterangan, serta catatan pembimbing dunia kerja.',
    formats: [DocumentFormat.DOCX, DocumentFormat.PDF]
  },
  {
    type: DocumentType.DAILY_JOURNAL,
    code: 'FORM-4',
    name: 'Jurnal Kegiatan PKL',
    description: 'Tabel kegiatan harian PKL dengan nomor urut, hari/tanggal, uraian unit kerja/pekerjaan, dan kolom Catatan* kosong khusus pembimbing.',
    formats: [DocumentFormat.DOCX, DocumentFormat.PDF]
  },
  {
    type: DocumentType.ACTIVITY_NOTE,
    code: 'FORM-5',
    name: 'Catatan Kegiatan PKL',
    description: 'Lembar catatan terperinci per pekerjaan meliputi agenda, pelaksanaan, foto, dan catatan instruktur.',
    formats: [DocumentFormat.DOCX, DocumentFormat.PDF]
  },
  {
    type: DocumentType.COMPLETE_BUNDLE,
    code: 'LENGKAP',
    name: 'Bundel Lengkap Jurnal PKL (Form 1–5)',
    description: 'Dokumen resmi lengkap mulai dari Sampul, Form-1 hingga Form-5 dalam satu berkas.',
    formats: [DocumentFormat.DOCX, DocumentFormat.PDF]
  }
];

function resolvePeriodRange(
  profile: StudentProfileWithSchedule,
  filters: DocumentFiltersInput
): { startDate: string; endDate: string; yearLabel: string; periodLabel: string } {
  const todayLocal = getTodayLocalDate(profile.timezone);
  const [ty, tm] = todayLocal.split('-').map(Number);

  if (filters.startDate && filters.endDate) {
    return {
      startDate: filters.startDate,
      endDate: filters.endDate,
      yearLabel: filters.endDate.slice(0, 4),
      periodLabel: `${formatIndonesianDate(filters.startDate, false)} s.d. ${formatIndonesianDate(filters.endDate, false)}`
    };
  }

  if (filters.usePklPeriod && profile.pklStartDate && profile.pklEndDate) {
    return {
      startDate: profile.pklStartDate,
      endDate: profile.pklEndDate,
      yearLabel: profile.pklEndDate.slice(0, 4),
      periodLabel: `${formatIndonesianDate(profile.pklStartDate, false)} s.d. ${formatIndonesianDate(profile.pklEndDate, false)}`
    };
  }

  const year = filters.year ?? ty;
  const month = filters.month ?? tm;
  const monthDates = getMonthDates(year, month);
  const monthStart = monthDates[0];
  const monthEnd = monthDates[monthDates.length - 1];

  // Respect user's exact PKL first attendance day when it falls inside this month
  const effectiveStart =
    profile.pklStartDate && profile.pklStartDate > monthStart && profile.pklStartDate <= monthEnd
      ? profile.pklStartDate
      : monthStart;

  return {
    startDate: effectiveStart,
    endDate: monthEnd,
    yearLabel: String(year),
    periodLabel:
      effectiveStart > monthStart
        ? `${getIndonesianMonthName(month)} ${year} (Mulai ${formatIndonesianDate(effectiveStart, false)})`
        : `${getIndonesianMonthName(month)} ${year}`
  };
}

function checkIdentityReadiness(profile: StudentProfileWithSchedule) {
  const warnings: string[] = [];
  if (!profile.fullName?.trim()) warnings.push('Nama lengkap peserta belum diisi');
  if (!profile.nisn?.trim()) warnings.push('NISN / Nomor identitas belum diisi');
  if (!profile.className?.trim()) warnings.push('Kelas belum diisi');
  if (!profile.schoolName?.trim()) warnings.push('Nama sekolah belum diisi');
  if (!profile.companyName?.trim()) warnings.push('Nama dunia kerja (IDUKA) belum diisi');
  if (!profile.instructorName?.trim()) warnings.push('Nama instruktur dunia kerja belum diisi');
  if (!profile.teacherName?.trim()) warnings.push('Nama guru pembimbing belum diisi');
  return warnings;
}

async function collectDocumentData(
  actor: AuthenticatedUser,
  profile: StudentProfileWithSchedule,
  filters: DocumentFiltersInput,
  loadPhotos: boolean
) {
  const prisma = getPrisma();
  const range = resolvePeriodRange(profile, filters);
  const warnings = checkIdentityReadiness(profile);

  const attendanceSummary = await getAttendanceSummary(actor, {
    startDate: range.startDate,
    endDate: range.endDate,
    studentId: profile.id
  });

  const attendanceDays: DocxAttendanceFormDay[] = attendanceSummary.dailyBreakdown
    .filter((d) => d.isEffectiveWorkday || d.attendanceId !== null)
    .map((d) => ({
      date: d.date,
      shortDate: formatShortSlashDate(d.date)
    }));

  const allowedJournalStatuses: JournalStatus[] = filters.includeDraftJournals
    ? [
        JournalStatus.DRAFT,
        JournalStatus.AI_GENERATED,
        JournalStatus.REVIEW_REQUIRED,
        JournalStatus.COMPLETED,
        JournalStatus.APPROVED
      ]
    : [JournalStatus.COMPLETED, JournalStatus.APPROVED];

  const journals = await prisma.dailyJournal.findMany({
    where: {
      studentId: profile.id,
      date: { gte: range.startDate, lte: range.endDate },
      status: { in: allowedJournalStatuses }
    },
    orderBy: { date: 'asc' },
    include: {
      activities: {
        orderBy: { orderIndex: 'asc' },
        include: { attachments: true }
      }
    }
  });

  const journalRows: DocxJournalRowData[] = journals.map((j, idx) => {
    const baseUnit =
      j.workUnit?.trim() ||
      Array.from(
        new Set(
          j.activities
            .map((a) => a.workUnit || a.title)
            .filter((v): v is string => Boolean(v && v.trim()))
        )
      ).join('; ');
    const titleStr = j.title?.trim();
    const combinedUnit =
      baseUnit && titleStr && baseUnit.toLowerCase() !== titleStr.toLowerCase()
        ? `${baseUnit} — ${titleStr}`
        : baseUnit || titleStr || 'Kegiatan PKL';

    const combinedNote =
      j.journalNotes?.trim() ||
      j.implementation?.trim() ||
      j.activities
        .map((a) => a.structuredNote || a.implementation || a.rawNote)
        .filter(Boolean)
        .join('\n') ||
      '-';

    return {
      sequenceNumber: idx + 1,
      dayName: getIndonesianDayName(j.date),
      date: j.date,
      formattedDate: formatIndonesianDate(j.date, true),
      workUnit: combinedUnit,
      activityNote: combinedNote,
      instructorComment: j.instructorNote ?? null
    };
  });

  const notesWhere: Prisma.ActivityNoteWhereInput = filters.activityNoteId
    ? { id: filters.activityNoteId, studentId: profile.id }
    : {
        studentId: profile.id,
        date: { gte: range.startDate, lte: range.endDate }
      };

  const rawNotes = await prisma.activityNote.findMany({
    where: notesWhere,
    orderBy: { date: 'asc' },
    include: {
      attachments: true,
      activityLinks: {
        include: {
          activity: {
            include: { attachments: true }
          }
        }
      }
    }
  });

  const activityNotes: DocxActivityNoteData[] = [];
  for (const n of rawNotes) {
    const photoAttachmentsMap = new Map<string, { storageKey: string; mimeType: string; fileName: string }>();
    for (const att of n.attachments) {
      if (att.mimeType === 'image/png' || att.mimeType === 'image/jpeg') {
        photoAttachmentsMap.set(att.id, {
          storageKey: att.storageKey,
          mimeType: att.mimeType,
          fileName: att.sanitizedName
        });
      }
    }
    for (const link of n.activityLinks) {
      for (const att of link.activity.attachments) {
        if (att.mimeType === 'image/png' || att.mimeType === 'image/jpeg') {
          photoAttachmentsMap.set(att.id, {
            storageKey: att.storageKey,
            mimeType: att.mimeType,
            fileName: att.sanitizedName
          });
        }
      }
    }

    const photos: DocxPhotoAttachment[] = [];
    if (loadPhotos) {
      for (const p of photoAttachmentsMap.values()) {
        try {
          const buf = await storageAdapter.readObject(p.storageKey);
          photos.push({ buffer: buf, mimeType: p.mimeType, fileName: p.fileName });
        } catch {
          // Ignore missing physical attachment during DOCX build
        }
      }
    }

    activityNotes.push({
      date: n.date,
      activityName: n.activityName,
      agenda: n.agenda,
      implementation: n.implementation,
      workProcess: n.workProcess,
      workResult: n.workResult,
      instructorNote: n.instructorNote,
      photos
    });
  }

  // If bundling COMPLETE_BUNDLE and no explicit Form-5 ActivityNote exists yet,
  // auto-build Form-5 entries from daily activities (prioritizing those with photo attachments).
  if (
    activityNotes.length === 0 &&
    filters.type === DocumentType.COMPLETE_BUNDLE &&
    !filters.activityNoteId
  ) {
    const journalActsWithPhotos = journals.filter((j) =>
      j.activities.some((a) =>
        a.attachments.some((att) => att.mimeType === 'image/png' || att.mimeType === 'image/jpeg')
      )
    );
    const sourceJournals = journalActsWithPhotos.length > 0 ? journalActsWithPhotos : journals.slice(0, 1);

    for (const j of sourceJournals) {
      const photos: DocxPhotoAttachment[] = [];
      if (loadPhotos) {
        for (const a of j.activities) {
          for (const att of a.attachments) {
            if (att.mimeType === 'image/png' || att.mimeType === 'image/jpeg') {
              try {
                const buf = await storageAdapter.readObject(att.storageKey);
                photos.push({ buffer: buf, mimeType: att.mimeType, fileName: att.sanitizedName });
              } catch {
                // Ignore missing file on disk
              }
            }
          }
        }
      }

      const agendaLines = Array.isArray(j.agenda)
        ? (j.agenda as string[]).map((item, idx) => `${idx + 1}. ${item}`).join('\n')
        : j.activities.map((a, idx) => `${idx + 1}. ${a.title}`).join('\n') || '-';

      activityNotes.push({
        date: j.date,
        activityName: j.title || j.activities[0]?.title || 'Kegiatan PKL Harian',
        agenda: agendaLines,
        implementation:
          j.implementation ||
          j.activities.map((a) => a.implementation || a.structuredNote || a.rawNote).join('\n') ||
          '-',
        workProcess: j.activities
          .map((a, idx) => `Tahap ${idx + 1}: ${a.structuredNote || a.rawNote}`)
          .join('\n'),
        workResult: j.workResult || j.activities.map((a) => a.workResult).filter(Boolean).join('; ') || null,
        instructorNote: null,
        photos
      });
    }
  }

  return {
    range,
    warnings,
    attendanceSummary,
    attendanceDays,
    journalRows,
    activityNotes
  };
}

export function getDocumentTemplatesCatalog() {
  return DOCUMENT_TEMPLATES_CATALOG;
}

export async function previewDocument(actor: AuthenticatedUser, filters: DocumentFiltersInput) {
  const profile = await resolveAuthorizedStudentProfile(actor, filters.studentId);
  const collected = await collectDocumentData(actor, profile, filters, false);

  const tpl = DOCUMENT_TEMPLATES_CATALOG.find((t) => t.type === filters.type);
  const readinessErrors: string[] = [];

  if (!profile.fullName?.trim() || !profile.schoolName?.trim() || !profile.companyName?.trim()) {
    readinessErrors.push(
      'Identitas wajib (Nama Lengkap, Sekolah, dan Nama Dunia Kerja) pada Profil PKL harus diisi sebelum mengekspor dokumen.'
    );
  }
  if (
    filters.type === DocumentType.DAILY_JOURNAL &&
    collected.journalRows.length === 0
  ) {
    readinessErrors.push(
      'Belum ada jurnal harian berstatus Selesai/Disetujui pada rentang tanggal ini (aktifkan opsi sertakan draf jika ingin meninjau draf).'
    );
  }
  if (
    filters.type === DocumentType.ACTIVITY_NOTE &&
    collected.activityNotes.length === 0
  ) {
    readinessErrors.push('Belum ada catatan kegiatan pada rentang tanggal yang dipilih.');
  }

  return {
    template: tpl,
    period: collected.range,
    warnings: collected.warnings,
    readinessErrors,
    canGenerate: readinessErrors.length === 0,
    identity: {
      fullName: profile.fullName,
      nisn: profile.nisn,
      className: profile.className,
      expertiseProgram: profile.expertiseProgram,
      schoolName: profile.schoolName,
      schoolAddress: profile.schoolAddress,
      companyName: profile.companyName,
      businessField: profile.businessField,
      companyAddress: profile.companyAddress,
      companyPhone: profile.companyPhone,
      companyLeaderName: profile.companyLeaderName,
      instructorName: profile.instructorName,
      teacherName: profile.teacherName,
      city: profile.city,
      pklStartDate: profile.pklStartDate,
      pklEndDate: profile.pklEndDate
    },
    attendanceDays: collected.attendanceDays,
    attendanceRecap: {
      present: collected.attendanceSummary.present,
      sick: collected.attendanceSummary.sick,
      permitted: collected.attendanceSummary.permitted,
      absent: collected.attendanceSummary.absent,
      totalWorkdays: collected.attendanceSummary.totalWorkdays,
      attendancePercentage: collected.attendanceSummary.attendancePercentage,
      instructorRecapNote: null
    },
    journalRows: collected.journalRows,
    activityNotes: collected.activityNotes.map((n) => ({
      ...n,
      formattedDate: formatIndonesianDate(n.date, true),
      photoCount: n.photos.length
    }))
  };
}

export async function generateOfficialDocument(
  actor: AuthenticatedUser,
  filters: DocumentFiltersInput,
  ipAddress?: string
) {
  const profile = await resolveAuthorizedStudentProfile(actor, filters.studentId);

  if (!profile.fullName?.trim() || !profile.schoolName?.trim() || !profile.companyName?.trim()) {
    throw new AppError(
      400,
      'INCOMPLETE_PROFILE_FOR_EXPORT',
      'Lengkapi Nama Lengkap, Nama Sekolah, dan Nama Dunia Kerja di Profil PKL terlebih dahulu sebelum mengekspor dokumen.'
    );
  }

  const collected = await collectDocumentData(actor, profile, filters, true);

  if (filters.type === DocumentType.DAILY_JOURNAL && collected.journalRows.length === 0) {
    throw new AppError(
      400,
      'NO_JOURNAL_DATA',
      'Tidak ada jurnal kegiatan PKL untuk periode yang dipilih.'
    );
  }

  if (filters.type === DocumentType.ACTIVITY_NOTE && collected.activityNotes.length === 0) {
    throw new AppError(
      400,
      'NO_ACTIVITY_NOTE_DATA',
      'Tidak ada catatan kegiatan PKL untuk periode yang dipilih.'
    );
  }

  const tpl = DOCUMENT_TEMPLATES_CATALOG.find((t) => t.type === filters.type);
  const title = `${tpl?.name || filters.type} (${collected.range.periodLabel})`;
  const safeSlug = profile.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const ext = filters.format === DocumentFormat.PDF ? 'pdf' : 'docx';
  const fileName = `Jurnal_PKL_${tpl?.code || filters.type}_${safeSlug || 'peserta'}.${ext}`;

  const prisma = getPrisma();
  const job = await prisma.generatedDocument.create({
    data: {
      studentId: profile.id,
      requestedById: actor.id,
      type: filters.type,
      format: filters.format,
      status: DocumentJobStatus.PROCESSING,
      title,
      filterParams: filters as unknown as Prisma.InputJsonValue,
      previewData: {
        period: collected.range,
        journalCount: collected.journalRows.length,
        activityNoteCount: collected.activityNotes.length
      }
    }
  });

  try {
    const todayFormatted = formatIndonesianDate(getTodayLocalDate(profile.timezone), false);
    const docxBuffer = await buildOfficialDocx({
      type: filters.type,
      identity: profile,
      yearLabel: collected.range.yearLabel,
      signatureDateLabel: todayFormatted,
      attendanceDays: collected.attendanceDays,
      attendanceRecap: {
        present: collected.attendanceSummary.present,
        sick: collected.attendanceSummary.sick,
        permitted: collected.attendanceSummary.permitted,
        absent: collected.attendanceSummary.absent,
        totalWorkdays: collected.attendanceSummary.totalWorkdays,
        instructorRecapNote: null,
        periodLabel: collected.range.periodLabel
      },
      journalRows: collected.journalRows,
      activityNotes: collected.activityNotes
    });

    let finalBuffer = docxBuffer;
    let mimeType =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    if (filters.format === DocumentFormat.PDF) {
      finalBuffer = await convertDocxBufferToPdf(docxBuffer, {
        title,
        subtitle: `${profile.fullName} — ${profile.companyName || ''}`,
        lines: collected.journalRows.map(
          (r) => `${r.sequenceNumber}. ${r.formattedDate} | ${r.workUnit} | ${r.activityNote}`
        )
      });
      mimeType = 'application/pdf';
    }

    const storageKey = `documents/${profile.id}/${crypto.randomUUID()}.${ext}`;
    await storageAdapter.saveObject(storageKey, finalBuffer);

    const completed = await prisma.generatedDocument.update({
      where: { id: job.id },
      data: {
        status: DocumentJobStatus.COMPLETED,
        storageKey,
        fileName,
        mimeType,
        fileSize: finalBuffer.length,
        completedAt: new Date()
      }
    });

    await recordAuditLog({
      actorId: actor.id,
      targetStudentId: profile.id,
      action: 'DOCUMENT_GENERATED',
      entityType: 'GeneratedDocument',
      entityId: completed.id,
      afterData: {
        type: completed.type,
        format: completed.format,
        fileName: completed.fileName,
        fileSize: completed.fileSize
      },
      ipAddress
    });

    return {
      ...completed,
      downloadUrl: `/api/v1/documents/${completed.id}/download`
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Gagal menghasilkan dokumen';
    await prisma.generatedDocument.update({
      where: { id: job.id },
      data: {
        status: DocumentJobStatus.FAILED,
        errorMessage: errMsg
      }
    });
    throw new AppError(500, 'DOCUMENT_GENERATION_FAILED', `Proses pembuatan dokumen gagal: ${errMsg}`);
  }
}

export async function listDocumentHistory(
  actor: AuthenticatedUser,
  query: {
    type?: DocumentType;
    format?: DocumentFormat;
    studentId?: string;
    page?: number;
    limit?: number;
  }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, query.studentId);
  const prisma = getPrisma();
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const where: Prisma.GeneratedDocumentWhereInput = {
    studentId: profile.id,
    ...(query.type ? { type: query.type } : {}),
    ...(query.format ? { format: query.format } : {})
  };

  const [total, items] = await Promise.all([
    prisma.generatedDocument.count({ where }),
    prisma.generatedDocument.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        requestedBy: { select: { id: true, name: true, role: true } }
      }
    })
  ]);

  return {
    items: items.map((d) => ({
      ...d,
      downloadUrl:
        d.status === DocumentJobStatus.COMPLETED
          ? `/api/v1/documents/${d.id}/download`
          : null
    })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function getDocumentById(actor: AuthenticatedUser, docId: string) {
  const prisma = getPrisma();
  const doc = await prisma.generatedDocument.findUnique({
    where: { id: docId },
    include: { requestedBy: { select: { id: true, name: true, role: true } } }
  });
  if (!doc) {
    throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan');
  }
  await resolveAuthorizedStudentProfile(actor, doc.studentId);
  return {
    ...doc,
    downloadUrl:
      doc.status === DocumentJobStatus.COMPLETED
        ? `/api/v1/documents/${doc.id}/download`
        : null
  };
}

export async function getDocumentDownloadStream(actor: AuthenticatedUser, docId: string) {
  const prisma = getPrisma();
  const doc = await prisma.generatedDocument.findUnique({ where: { id: docId } });
  if (!doc) {
    throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan');
  }
  await resolveAuthorizedStudentProfile(actor, doc.studentId);

  if (doc.status !== DocumentJobStatus.COMPLETED || !doc.storageKey) {
    throw new AppError(400, 'DOCUMENT_NOT_READY', 'Dokumen belum selesai diproses');
  }

  let buffer: Buffer;
  try {
    buffer = await storageAdapter.readObject(doc.storageKey);
  } catch {
    throw new AppError(404, 'DOCUMENT_FILE_MISSING', 'File dokumen tidak ditemukan di penyimpanan');
  }
  return { doc, buffer };
}
