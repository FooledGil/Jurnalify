import { ActivityNoteStatus } from '@prisma/client';
import { z } from 'zod';
import { isValidLocalDate } from '../../utils/dateUtils';

export const createActivityNoteSchema = z.object({
  date: z.string().refine(isValidLocalDate, 'Tanggal catatan kegiatan tidak valid').optional(),
  activityIds: z.array(z.string().uuid()).optional().default([]),
  activityName: z.string().trim().max(220).optional(),
  agenda: z.string().trim().max(3000).optional(),
  implementation: z.string().trim().max(5000).optional(),
  workProcess: z.string().trim().max(6000).optional(),
  workResult: z.string().trim().max(3000).nullable().optional(),
  instructorNote: z.string().trim().max(2000).nullable().optional(),
  attachmentIds: z.array(z.string().uuid()).optional(),
  status: z.nativeEnum(ActivityNoteStatus).optional().default(ActivityNoteStatus.DRAFT)
});

export const updateActivityNoteSchema = z.object({
  date: z.string().refine(isValidLocalDate, 'Tanggal catatan kegiatan tidak valid').optional(),
  activityIds: z.array(z.string().uuid()).optional(),
  activityName: z.string().trim().min(2).max(220).optional(),
  agenda: z.string().trim().min(2).max(3000).optional(),
  implementation: z.string().trim().min(2).max(5000).optional(),
  workProcess: z.string().trim().min(2).max(6000).optional(),
  workResult: z.string().trim().max(3000).nullable().optional(),
  instructorNote: z.string().trim().max(2000).nullable().optional(),
  attachmentIds: z.array(z.string().uuid()).optional(),
  status: z.nativeEnum(ActivityNoteStatus).optional()
});
