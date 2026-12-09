import { DocumentType } from '@prisma/client';

export interface DocxIdentityData {
  fullName: string;
  gender?: string | null;
  nisn?: string | null;
  className?: string | null;
  expertiseProgram?: string | null;
  birthPlaceDate?: string | null;
  bloodType?: string | null;
  schoolName?: string | null;
  schoolAddress?: string | null;
  studentPhone?: string | null;
  parentName?: string | null;
  parentAddress?: string | null;
  parentPhone?: string | null;
  companyName?: string | null;
  businessField?: string | null;
  companyAddress?: string | null;
  companyPhone?: string | null;
  companyLeaderName?: string | null;
  instructorName?: string | null;
  teacherName?: string | null;
  city?: string | null;
  pklStartDate?: string | null;
  pklEndDate?: string | null;
  recapInstructorNote?: string | null;
}

export interface DocxAttendanceFormDay {
  date: string;
  shortDate: string; // e.g. 08/12/26
}

export interface DocxAttendanceRecapData {
  present: number;
  sick: number;
  permitted: number;
  absent: number;
  totalWorkdays: number;
  instructorRecapNote?: string | null;
  periodLabel?: string;
}

export interface DocxJournalRowData {
  sequenceNumber: number;
  dayName: string;
  date: string;
  formattedDate: string;
  workUnit: string;
  activityNote: string;
  instructorComment?: string | null;
}

export interface DocxPhotoAttachment {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}

export interface EmbeddedDocxPhoto {
  rId: string;
  name: string;
  cx: number;
  cy: number;
  docPrId: number;
}

export type AddImageToPackageFn = (
  buffer: Buffer,
  mimeType: string,
  fileName: string
) => EmbeddedDocxPhoto | null;

export interface DocxActivityNoteData {
  date: string;
  activityName: string;
  agenda: string;
  implementation: string;
  workProcess: string;
  workResult?: string | null;
  instructorNote?: string | null;
  photos: DocxPhotoAttachment[];
}

export interface BuildDocxPayload {
  type: DocumentType;
  identity: DocxIdentityData;
  yearLabel: string;
  signatureDateLabel?: string;
  attendanceDays?: DocxAttendanceFormDay[];
  attendanceRecap?: DocxAttendanceRecapData;
  journalRows?: DocxJournalRowData[];
  activityNotes?: DocxActivityNoteData[];
}
