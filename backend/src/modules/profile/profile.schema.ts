import { z } from 'zod';
import { isValidLocalDate } from '../../utils/dateUtils';

const optionalNullableString = z
  .string()
  .trim()
  .max(250)
  .nullable()
  .optional()
  .transform((v) => (v === '' ? null : v));

const optionalLocalDate = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v) => (v === '' ? null : v))
  .refine((v) => !v || isValidLocalDate(v), {
    message: 'Format tanggal harus YYYY-MM-DD yang valid'
  });

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(150).optional(),
    gender: z.enum(['L', 'P']).nullable().optional(),
    nisn: optionalNullableString,
    className: optionalNullableString,
    expertiseProgram: optionalNullableString,
    birthPlaceDate: optionalNullableString,
    bloodType: optionalNullableString,
    schoolName: optionalNullableString,
    schoolAddress: optionalNullableString,
    studentPhone: optionalNullableString,
    parentName: optionalNullableString,
    parentAddress: optionalNullableString,
    parentPhone: optionalNullableString,
    companyName: optionalNullableString,
    businessField: optionalNullableString,
    companyAddress: optionalNullableString,
    companyPhone: optionalNullableString,
    companyLeaderName: optionalNullableString,
    instructorName: optionalNullableString,
    teacherName: optionalNullableString,
    city: optionalNullableString,
    pklStartDate: optionalLocalDate,
    pklEndDate: optionalLocalDate,
    timezone: z.string().trim().min(3).max(60).optional(),
    activeWorkdays: z
      .array(z.number().int().min(1).max(7))
      .min(1, 'Pilih minimal satu hari kerja')
      .optional(),
    startTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Format jam mulai HH:mm')
      .nullable()
      .optional(),
    endTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Format jam selesai HH:mm')
      .nullable()
      .optional(),
    specialWorkDates: z.array(z.string()).optional(),
    customOffDates: z.array(z.string()).optional()
  })
  .refine(
    (data) => {
      if (data.pklStartDate && data.pklEndDate) {
        return data.pklStartDate <= data.pklEndDate;
      }
      return true;
    },
    {
      message: 'Tanggal selesai PKL tidak boleh sebelum tanggal mulai PKL',
      path: ['pklEndDate']
    }
  );

export const assignSupervisorsSchema = z.object({
  instructorUserId: z.string().uuid().nullable().optional(),
  teacherUserId: z.string().uuid().nullable().optional()
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AssignSupervisorsInput = z.infer<typeof assignSupervisorsSchema>;
