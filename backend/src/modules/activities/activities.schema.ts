import { ActivityStatus } from '@prisma/client';
import { z } from 'zod';
import { isValidLocalDate } from '../../utils/dateUtils';

export const listActivitiesQuerySchema = z.object({
  date: z.string().refine(isValidLocalDate, 'Tanggal tidak valid').optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  projectId: z.string().uuid().optional(),
  studentId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30)
});

export const createActivitySchema = z.object({
  date: z.string().refine(isValidLocalDate, 'Tanggal kegiatan tidak valid (YYYY-MM-DD)'),
  title: z.string().trim().min(2, 'Judul kegiatan minimal 2 karakter').max(200),
  rawNote: z.string().trim().min(1, 'Catatan asli tidak boleh kosong').max(5000),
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

export const updateActivitySchema = createActivitySchema.partial().omit({ date: true });
