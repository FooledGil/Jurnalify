import { ActivityStatus, JournalStatus } from '@prisma/client';
import { z } from 'zod';
import { isValidLocalDate } from '../../utils/dateUtils';

export const activityInputSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().max(200).optional(),
  rawNote: z.string().trim().min(1, 'Catatan kegiatan tidak boleh kosong').max(5000),
  workUnit: z.string().trim().max(200).nullable().optional(),
  structuredNote: z.string().trim().max(5000).nullable().optional(),
  agenda: z.array(z.string().trim()).optional(),
  implementation: z.string().trim().max(5000).nullable().optional(),
  workResult: z.string().trim().max(2000).nullable().optional(),
  additionalNotes: z.string().trim().max(2000).nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  templateId: z.string().uuid().nullable().optional(),
  attachmentIds: z.array(z.string().uuid()).optional(),
  status: z.nativeEnum(ActivityStatus).optional()
});

export const createJournalSchema = z.object({
  date: z.string().refine(isValidLocalDate, 'Tanggal kegiatan tidak valid (gunakan YYYY-MM-DD)'),
  status: z
    .enum([
      JournalStatus.DRAFT,
      JournalStatus.AI_GENERATED,
      JournalStatus.REVIEW_REQUIRED
    ])
    .optional()
    .default(JournalStatus.DRAFT),
  title: z.string().trim().max(200).nullable().optional(),
  summary: z.string().trim().max(3000).nullable().optional(),
  workUnit: z.string().trim().max(200).nullable().optional(),
  agenda: z.array(z.string().trim()).optional(),
  implementation: z.string().trim().max(5000).nullable().optional(),
  workResult: z.string().trim().max(2000).nullable().optional(),
  journalNotes: z.string().trim().max(3000).nullable().optional(),
  missingInformation: z.array(z.string().trim()).optional(),
  activities: z.array(activityInputSchema).min(1, 'Masukkan minimal satu aktivitas kegiatan')
});

export const updateJournalSchema = z.object({
  status: z
    .enum([
      JournalStatus.DRAFT,
      JournalStatus.AI_GENERATED,
      JournalStatus.REVIEW_REQUIRED
    ])
    .optional(),
  title: z.string().trim().max(200).nullable().optional(),
  summary: z.string().trim().max(3000).nullable().optional(),
  workUnit: z.string().trim().max(200).nullable().optional(),
  agenda: z.array(z.string().trim()).optional(),
  implementation: z.string().trim().max(5000).nullable().optional(),
  workResult: z.string().trim().max(2000).nullable().optional(),
  journalNotes: z.string().trim().max(3000).nullable().optional(),
  missingInformation: z.array(z.string().trim()).optional(),
  activities: z.array(activityInputSchema).optional()
});

export const listJournalsQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  startDate: z.string().refine(isValidLocalDate, 'Tanggal mulai tidak valid').optional(),
  endDate: z.string().refine(isValidLocalDate, 'Tanggal selesai tidak valid').optional(),
  status: z.nativeEnum(JournalStatus).optional(),
  projectId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional(),
  studentId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const approveJournalSchema = z.object({
  instructorNote: z.string().trim().max(1500).nullable().optional()
});

export const reviseJournalSchema = z.object({
  reason: z.string().trim().min(3, 'Alasan revisi minimal 3 karakter').max(1000).optional(),
  targetStatus: z
    .enum([JournalStatus.DRAFT, JournalStatus.REVIEW_REQUIRED])
    .optional()
    .default(JournalStatus.REVIEW_REQUIRED)
});
