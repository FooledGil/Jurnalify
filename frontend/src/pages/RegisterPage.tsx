import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BookOpenCheck, Loader2, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getApiErrorMessage } from '../lib/apiClient';

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter'),
    email: z.string().trim().email('Format email tidak valid'),
    username: z
      .string()
      .trim()
      .optional()
      .refine(
        (v) => !v || /^[a-zA-Z0-9._-]{3,50}$/.test(v),
        'Username minimal 3 karakter (huruf, angka, titik, atau garis bawah)'
      ),
    schoolName: z.string().trim().optional(),
    className: z.string().trim().optional(),
    companyName: z.string().trim().optional(),
    password: z.string().min(8, 'Password minimal 8 karakter'),
    confirmPassword: z.string().min(1, 'Konfirmasi password wajib diisi')
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Konfirmasi password tidak cocok',
    path: ['confirmPassword']
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { isAuthenticated, register: registerUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema)
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerUser({
        name: values.name,
        email: values.email,
        username: values.username || undefined,
        password: values.password,
        schoolName: values.schoolName || undefined,
        className: values.className || undefined,
        companyName: values.companyName || undefined
      });
      toast.success('Pendaftaran berhasil. Lengkapi profil PKL Anda jika diperlukan.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Pendaftaran gagal. Silakan periksa data Anda.'));
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-lg">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <BookOpenCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Daftar Akun Jurnal PKL
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Buat akunmu dalam hitungan detik — isi jurnal harian lebih gampang daripada ketik manual di DOCX.
          </p>
        </div>

        <div className="mt-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
                  Nama Lengkap
                </label>
                <input
                  id="reg-name"
                  type="text"
                  placeholder="Contoh: Rania Permata"
                  {...register('name')}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500"
                />
                {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  placeholder="nama@email.com"
                  {...register('email')}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-username" className="block text-sm font-medium text-slate-700">
                  Username (opsional)
                </label>
                <input
                  id="reg-username"
                  type="text"
                  placeholder="rania.pkl"
                  {...register('username')}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500"
                />
                {errors.username && (
                  <p className="mt-1 text-xs text-rose-600">{errors.username.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-school" className="block text-sm font-medium text-slate-700">
                  Nama Sekolah
                </label>
                <input
                  id="reg-school"
                  type="text"
                  placeholder="SMK ..."
                  {...register('schoolName')}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="reg-class" className="block text-sm font-medium text-slate-700">
                  Kelas
                </label>
                <input
                  id="reg-class"
                  type="text"
                  placeholder="XII RPL 1"
                  {...register('className')}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="reg-company" className="block text-sm font-medium text-slate-700">
                  Nama Dunia Kerja / IDUKA (opsional)
                </label>
                <input
                  id="reg-company"
                  type="text"
                  placeholder="PT / CV tempat PKL"
                  {...register('companyName')}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  placeholder="Minimal 8 karakter"
                  {...register('password')}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500"
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-confirm-password"
                  className="block text-sm font-medium text-slate-700"
                >
                  Konfirmasi Password
                </label>
                <input
                  id="reg-confirm-password"
                  type="password"
                  placeholder="Ulangi password"
                  {...register('confirmPassword')}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500"
                />
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Mendaftarkan akun...</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Daftar Sekarang</span>
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Sudah memiliki akun?{' '}
            <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
