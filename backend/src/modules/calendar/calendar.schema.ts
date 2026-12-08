import { HolidayType } from '@prisma/client';
import { z } from 'zod';
import { isValidLocalDate } from '../../utils/dateUtils';

export const monthQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2050).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  studentId: z.string().uuid().optional()
});

export const dayQuerySchema = z.object({
  date: z
    .string()
    .refine((v) => isValidLocalDate(v), 'Format tanggal harus YYYY-MM-DD yang valid')
    .optional(),
  studentId: z.string().uuid().optional()
});

export const updateWorkdaysSchema = z.object({
  activeWorkdays: z.array(z.number().int().min(1).max(7)).min(1, 'Minimal satu hari kerja aktif'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  specialWorkDates: z.array(z.string().refine(isValidLocalDate)).optional(),
  customOffDates: z.array(z.string().refine(isValidLocalDate)).optional()
});

export const createHolidaySchema = z.object({
  date: z.string().refine(isValidLocalDate, 'Tanggal hari libur tidak valid'),
  name: z.string().trim().min(2, 'Nama hari libur minimal 2 karakter').max(150),
  type: z.nativeEnum(HolidayType).default(HolidayType.COMPANY),
  description: z.string().trim().max(300).optional(),
  isGlobal: z.boolean().optional().default(false)
});
