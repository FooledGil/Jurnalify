import { ProjectStatus } from '@prisma/client';
import { z } from 'zod';
import { isValidLocalDate } from '../../utils/dateUtils';

export const createProjectSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama proyek minimal 2 karakter').max(180),
    description: z.string().trim().max(1500).nullable().optional(),
    workUnit: z.string().trim().max(180).nullable().optional(),
    startDate: z.string().refine(isValidLocalDate, 'Tanggal mulai proyek tidak valid'),
    endDate: z
      .string()
      .nullable()
      .optional()
      .transform((v) => (v === '' ? null : v))
      .refine((v) => !v || isValidLocalDate(v), 'Tanggal selesai proyek tidak valid'),
    status: z.nativeEnum(ProjectStatus).optional().default(ProjectStatus.ACTIVE)
  })
  .refine((d) => !d.endDate || d.startDate <= d.endDate, {
    message: 'Tanggal selesai tidak boleh sebelum tanggal mulai',
    path: ['endDate']
  });

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(1500).nullable().optional(),
  workUnit: z.string().trim().max(180).nullable().optional(),
  startDate: z.string().refine(isValidLocalDate, 'Tanggal mulai proyek tidak valid').optional(),
  endDate: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v))
    .refine((v) => !v || isValidLocalDate(v), 'Tanggal selesai proyek tidak valid'),
  status: z.nativeEnum(ProjectStatus).optional()
});

export const createTemplateSchema = z.object({
  name: z.string().trim().min(2, 'Nama template minimal 2 karakter').max(150),
  category: z.string().trim().min(2, 'Kategori minimal 2 karakter').max(100),
  defaultWorkUnit: z.string().trim().max(180).nullable().optional(),
  promptHint: z.string().trim().max(500).nullable().optional(),
  structureHint: z.string().trim().max(1000).nullable().optional()
});

export const updateTemplateSchema = createTemplateSchema.partial();
