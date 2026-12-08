import { AttendanceStatus, CorrectionStatus } from '@prisma/client';
import { z } from 'zod';
import { isValidLocalDate } from '../../utils/dateUtils';

export const attendanceListQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  startDate: z.string().refine(isValidLocalDate, 'Tanggal mulai tidak valid').optional(),
  endDate: z.string().refine(isValidLocalDate, 'Tanggal akhir tidak valid').optional(),
  status: z.nativeEnum(AttendanceStatus).optional(),
  studentId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(31)
});

export const recordAttendanceSchema = z.object({
  date: z.string().refine(isValidLocalDate, 'Tanggal kehadiran tidak valid (YYYY-MM-DD)'),
  status: z.nativeEnum(AttendanceStatus),
  notes: z.string().trim().max(500).nullable().optional(),
  proofAttachmentId: z.string().uuid().nullable().optional(),
  studentId: z.string().uuid().optional()
});

export const updateAttendanceSchema = z.object({
  status: z.nativeEnum(AttendanceStatus).optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  proofAttachmentId: z.string().uuid().nullable().optional()
});

export const submitCorrectionSchema = z.object({
  date: z.string().refine(isValidLocalDate, 'Tanggal pengajuan koreksi tidak valid'),
  requestedStatus: z.enum([
    AttendanceStatus.PRESENT,
    AttendanceStatus.SICK,
    AttendanceStatus.PERMITTED,
    AttendanceStatus.ABSENT
  ]),
  reason: z.string().trim().min(5, 'Alasan koreksi minimal 5 karakter').max(500),
  proofAttachmentId: z.string().uuid().nullable().optional()
});

export const reviewCorrectionSchema = z.object({
  status: z.enum([CorrectionStatus.APPROVED, CorrectionStatus.REJECTED]),
  reviewNote: z.string().trim().max(500).nullable().optional()
});
