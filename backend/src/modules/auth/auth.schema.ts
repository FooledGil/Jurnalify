import { Role } from '@prisma/client';
import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter')
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh berisi huruf, angka, titik, atau garis bawah')
    .optional(),
  password: z.string().min(8, 'Password minimal 8 karakter').max(100),
  role: z.nativeEnum(Role).optional().default(Role.STUDENT),
  schoolName: z.string().trim().max(160).optional(),
  className: z.string().trim().max(60).optional(),
  expertiseProgram: z.string().trim().max(120).optional(),
  companyName: z.string().trim().max(160).optional()
});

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
