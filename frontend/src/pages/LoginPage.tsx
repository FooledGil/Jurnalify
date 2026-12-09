import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BookOpenCheck, Eye, EyeOff, Loader2, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { animatePageEntrance } from '../lib/animations';
import { getApiErrorMessage } from '../lib/apiClient';

const loginSchema = z.object({
  identifier: z.string().trim().min(2, 'Masukkan email atau username Anda'),
  password: z.string().min(1, 'Password wajib diisi')
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const pageRef = useRef<HTMLDivElement>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' }
  });

  useEffect(() => {
    animatePageEntrance(pageRef.current);
  }, []);

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values);
      toast.success(`Selamat datang kembali, ${user.name}`);
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Gagal masuk. Periksa email dan password Anda.'));
    }
  };

  return (
    <div
      ref={pageRef}
      className="flex min-h-screen flex-col justify-center bg-[#0C0D0F] px-4 py-12 sm:px-6 lg:px-8"
    >
      <div className="mx-auto w-full max-w-md">
        <div data-gsap-stagger className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#151619] text-white shadow-inner">
            <BookOpenCheck className="h-5 w-5 text-[#6EA1FF]" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-100">
            Masuk ke Jurnal PKL Smart
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Catat kegiatan PKL harian dengan cepat dan unduh file Word (.docx) resmi siap cetak.
          </p>
        </div>

        <div data-gsap-stagger className="minimal-surface mt-8 p-6 sm:p-8">
          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-identifier"
                className="block text-xs font-medium text-zinc-300"
              >
                Email atau Username
              </label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                placeholder="nama@sekolah.sch.id"
                {...register('identifier')}
                className="minimal-input mt-1.5"
              />
              {errors.identifier && (
                <p className="mt-1 text-xs text-rose-400">{errors.identifier.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-zinc-300"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan password"
                  {...register('password')}
                  className="minimal-input pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-500 hover:text-zinc-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>
              )}
            </div>

            <button type="submit" disabled={isSubmitting} className="minimal-btn-primary w-full">
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Masuk</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-white/[0.07] pt-5">
            <p className="text-center text-xs font-medium text-zinc-400">
              Baru pertama kali menggunakan?
            </p>
            <Link
              to="/register"
              className="minimal-btn-secondary mt-2.5 w-full"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Buat Akun Murid Baru (Daftar)</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
