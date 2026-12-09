import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarPlus, HelpCircle, KeyRound, Loader2, LogOut, Trash2 } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { PageContainer } from '../components/common/PageContainer';
import type { AppLayoutOutletContext } from '../components/layout/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getReducedMotionSetting, setReducedMotionPreference } from '../lib/animations';
import { getApiErrorMessage } from '../lib/apiClient';
import { formatIndonesianDate } from '../lib/dateFormat';
import { authService } from '../services/auth.service';
import { calendarService } from '../services/calendar.service';
import type { HolidayType } from '../types/models';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Masukkan password saat ini'),
    newPassword: z.string().min(8, 'Password baru minimal 8 karakter'),
    confirmPassword: z.string().min(1, 'Konfirmasi password baru')
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Konfirmasi password tidak cocok',
    path: ['confirmPassword']
  });

export function SettingsPage() {
  const { user, activeStudentId, logout } = useAuth();
  const outlet = useOutletContext<AppLayoutOutletContext | undefined>();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [reducedMotion, setReducedMotion] = useState(getReducedMotionSetting());
  const [holDate, setHolDate] = useState('');
  const [holName, setHolName] = useState('');
  const [holType, setHolType] = useState<HolidayType>('COMPANY');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema)
  });

  const holidaysQuery = useQuery({
    queryKey: ['holidays', activeStudentId],
    queryFn: () => calendarService.listHolidays({ studentId: activeStudentId })
  });

  const addHolidayMutation = useMutation({
    mutationFn: () =>
      calendarService.createHoliday({
        date: holDate,
        name: holName,
        type: holType,
        isGlobal: false,
        studentId: activeStudentId
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['holidays'] });
      void queryClient.invalidateQueries({ queryKey: ['calendar'] });
      setHolDate('');
      setHolName('');
      toast.success('Hari libur berhasil ditambahkan.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const deleteHolidayMutation = useMutation({
    mutationFn: (id: string) => calendarService.deleteHoliday(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['holidays'] });
      void queryClient.invalidateQueries({ queryKey: ['calendar'] });
      toast.info('Hari libur dihapus.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const onChangePassword = async (vals: z.infer<typeof passwordSchema>) => {
    try {
      await authService.changePassword({
        currentPassword: vals.currentPassword,
        newPassword: vals.newPassword
      });
      reset();
      toast.success('Password diperbarui. Silakan masuk kembali dengan password baru.');
      await logout();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <PageContainer
      title="Pengaturan Akun & Preferensi"
      description="Kelola keamanan akun, panduan penggunaan aplikasi, dan daftar hari libur PKL."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account & Preferences */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Informasi Akun</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Nama</dt>
                <dd className="font-semibold text-slate-900">{user?.name}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-medium text-slate-800">{user?.email}</dd>
              </div>
            </dl>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-bold text-slate-900">Panduan Penggunaan</h3>
            <p className="mt-1 text-xs text-slate-500">
              Putar ulang pengenalan singkat tombol dan fitur utama Jurnal PKL Smart kapan saja.
            </p>
            <button
              type="button"
              onClick={() => outlet?.openGuide?.()}
              className="mt-2.5 inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>Tampilkan Panduan Aplikasi</span>
            </button>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-bold text-slate-900">Aksesibilitas Gerakan</h3>
            <label className="mt-2 flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => {
                  setReducedMotion(e.target.checked);
                  setReducedMotionPreference(e.target.checked);
                  toast.info(
                    e.target.checked
                      ? 'Mode kurangi animasi diaktifkan.'
                      : 'Animasi antarmuka ringan diaktifkan.'
                  );
                }}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Kurangi animasi antarmuka (Reduced Motion)
            </label>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" />
              Keluar dari Sesi
            </button>
          </div>
        </section>

        {/* Change Password */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">Ubah Password</h2>
          </div>

          <form onSubmit={handleSubmit(onChangePassword)} className="mt-4 space-y-3">
            <div>
              <label htmlFor="pw-curr" className="block text-xs font-medium text-slate-700">
                Password Saat Ini
              </label>
              <input
                id="pw-curr"
                type="password"
                {...register('currentPassword')}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.currentPassword && (
                <p className="mt-1 text-xs text-rose-600">{errors.currentPassword.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="pw-new" className="block text-xs font-medium text-slate-700">
                Password Baru
              </label>
              <input
                id="pw-new"
                type="password"
                {...register('newPassword')}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.newPassword && (
                <p className="mt-1 text-xs text-rose-600">{errors.newPassword.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="pw-conf" className="block text-xs font-medium text-slate-700">
                Konfirmasi Password Baru
              </label>
              <input
                id="pw-conf"
                type="password"
                {...register('confirmPassword')}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Perbarui Password
            </button>
          </form>
        </section>
      </div>

      {/* Custom Holidays Manager */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <CalendarPlus className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            Hari Libur Nasional & Libur Khusus Tempat PKL
          </h2>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <input
            type="date"
            aria-label="Tanggal libur"
            value={holDate}
            onChange={(e) => setHolDate(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            aria-label="Nama hari libur"
            value={holName}
            onChange={(e) => setHolName(e.target.value)}
            placeholder="Nama hari libur..."
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            aria-label="Jenis hari libur"
            value={holType}
            onChange={(e) => setHolType(e.target.value as HolidayType)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="COMPANY">Libur Dunia Kerja</option>
            <option value="SCHOOL">Libur Sekolah</option>
            <option value="NATIONAL">Libur Nasional</option>
            <option value="SPECIAL">Jadwal Khusus</option>
          </select>
          <button
            type="button"
            disabled={!holDate || holName.trim().length < 2 || addHolidayMutation.isPending}
            onClick={() => addHolidayMutation.mutate()}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Tambah Libur
          </button>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {(holidaysQuery.data ?? []).map((h) => (
            <div key={h.id} className="flex items-center justify-between py-2.5 text-sm">
              <div>
                <span className="font-semibold text-slate-900">{h.name}</span>
                <span className="ml-2 text-xs text-slate-500">
                  {formatIndonesianDate(h.date, true)} • {h.type}
                </span>
              </div>
              {h.studentId && (
                <button
                  type="button"
                  onClick={() => deleteHolidayMutation.mutate(h.id)}
                  aria-label={`Hapus libur ${h.name}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
