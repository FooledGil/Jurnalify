import { DocumentFormat, DocumentType } from '@prisma/client';
import { z } from 'zod';
import { isValidLocalDate } from '../../utils/dateUtils';

export const documentFiltersSchema = z
  .object({
    type: z.nativeEnum(DocumentType),
    format: z.nativeEnum(DocumentFormat).optional().default(DocumentFormat.DOCX),
    startDate: z
      .string()
      .optional()
      .transform((v) => (v === '' ? undefined : v))
      .refine((v) => !v || isValidLocalDate(v), 'Tanggal mulai tidak valid'),
    endDate: z
      .string()
      .optional()
      .transform((v) => (v === '' ? undefined : v))
      .refine((v) => !v || isValidLocalDate(v), 'Tanggal akhir tidak valid'),
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2020).max(2100).optional(),
    usePklPeriod: z.boolean().optional().default(false),
    activityNoteId: z.string().uuid().optional(),
    studentId: z.string().uuid().optional(),
    includeDraftJournals: z.boolean().optional().default(false)
  })
  .refine((d) => !d.startDate || !d.endDate || d.startDate <= d.endDate, {
    message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai',
    path: ['endDate']
  });

export const documentHistoryQuerySchema = z.object({
  type: z.nativeEnum(DocumentType).optional(),
  format: z.nativeEnum(DocumentFormat).optional(),
  studentId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export type DocumentFiltersInput = z.infer<typeof documentFiltersSchema>;
