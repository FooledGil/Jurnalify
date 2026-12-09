import { Role } from '@prisma/client';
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

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(150),
    email: z.string().trim().email('Format email tidak valid').toLowerCase(),
    username: z
      .string()
      .trim()
      .min(3, 'Username minimal 3 karakter')
      .max(50)
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        'Username hanya boleh berisi huruf, angka, titik, atau garis bawah'
      )
      .optional(),
    password: z.string().min(8, 'Password minimal 8 karakter').max(100),
    role: z.nativeEnum(Role).optional().default(Role.STUDENT),

    // Complete Form-1 student identity & parent info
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

    // IDUKA / Workplace & mentors
    companyName: optionalNullableString,
    businessField: optionalNullableString,
    companyAddress: optionalNullableString,
    companyPhone: optionalNullableString,
    companyLeaderName: optionalNullableString,
    instructorName: optionalNullableString,
    teacherName: optionalNullableString,
    city: optionalNullableString,

    // Custom PKL start date (not restricted to day 1) & workplace-specific active workdays
    pklStartDate: optionalLocalDate,
    pklEndDate: optionalLocalDate,
    timezone: z.string().trim().min(3).max(60).optional().default('Asia/Jakarta'),
    activeWorkdays: z
      .array(z.number().int().min(1).max(7))
      .min(1, 'Pilih minimal satu hari kerja aktif')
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
      .optional()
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

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(2, 'Masukkan email atau username').optional(),
    email: z.string().trim().optional(),
    password: z.string().min(1, 'Password wajib diisi')
  })
  .refine((val) => Boolean(val.identifier || val.email), {
    message: 'Email atau username wajib diisi',
    path: ['identifier']
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Password saat ini wajib diisi'),
  newPassword: z.string().min(8, 'Password baru minimal 8 karakter').max(100)
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
