import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Loader2, Save } from 'lucide-react';
import type { ProfileCompleteness, StudentProfile } from '../../types/models';

const WEEKDAYS = [
  { id: 1, label: 'Senin' },
  { id: 2, label: 'Selasa' },
  { id: 3, label: 'Rabu' },
  { id: 4, label: 'Kamis' },
  { id: 5, label: 'Jumat' },
  { id: 6, label: 'Sabtu' },
  { id: 7, label: 'Minggu' }
];

const profileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter'),
    gender: z.enum(['L', 'P', '']).optional(),
    nisn: z.string().trim().optional(),
    className: z.string().trim().optional(),
    expertiseProgram: z.string().trim().optional(),
    birthPlaceDate: z.string().trim().optional(),
    bloodType: z.string().trim().optional(),
    schoolName: z.string().trim().optional(),
    schoolAddress: z.string().trim().optional(),
    studentPhone: z.string().trim().optional(),
    parentName: z.string().trim().optional(),
    parentAddress: z.string().trim().optional(),
    parentPhone: z.string().trim().optional(),
    companyName: z.string().trim().optional(),
    businessField: z.string().trim().optional(),
    companyAddress: z.string().trim().optional(),
    companyPhone: z.string().trim().optional(),
    companyLeaderName: z.string().trim().optional(),
    instructorName: z.string().trim().optional(),
    teacherName: z.string().trim().optional(),
    city: z.string().trim().optional(),
    pklStartDate: z.string().optional(),
    pklEndDate: z.string().optional(),
    timezone: z.string().trim().min(3),
    startTime: z.string().optional(),
    endTime: z.string().optional()
  })
  .refine((d) => !d.pklStartDate || !d.pklEndDate || d.pklStartDate <= d.pklEndDate, {
    message: 'Tanggal selesai PKL tidak boleh sebelum tanggal mulai PKL',
    path: ['pklEndDate']
  });

export type ProfileFormValues = z.infer<typeof profileSchema> & {
  activeWorkdays: number[];
};

interface ProfileFormProps {
  profile: StudentProfile;
  completeness: ProfileCompleteness;
  isSaving: boolean;
  onSave: (values: ProfileFormValues) => void;
}

export function ProfileForm({ profile, completeness, isSaving, onSave }: ProfileFormProps) {
  const [activeWorkdays, setActiveWorkdays] = useState<number[]>(
    profile.workSchedule?.activeWorkdays ?? [1, 2, 3, 4, 5]
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: profile.fullName || '',
      gender: profile.gender || '',
      nisn: profile.nisn || '',
      className: profile.className || '',
      expertiseProgram: profile.expertiseProgram || '',
      birthPlaceDate: profile.birthPlaceDate || '',
      bloodType: profile.bloodType || '',
      schoolName: profile.schoolName || '',
      schoolAddress: profile.schoolAddress || '',
      studentPhone: profile.studentPhone || '',
      parentName: profile.parentName || '',
      parentAddress: profile.parentAddress || '',
      parentPhone: profile.parentPhone || '',
      companyName: profile.companyName || '',
      businessField: profile.businessField || '',
      companyAddress: profile.companyAddress || '',
      companyPhone: profile.companyPhone || '',
      companyLeaderName: profile.companyLeaderName || '',
      instructorName: profile.instructorName || '',
      teacherName: profile.teacherName || '',
      city: profile.city || '',
      pklStartDate: profile.pklStartDate || '',
      pklEndDate: profile.pklEndDate || '',
      timezone: profile.timezone || 'Asia/Jakarta',
      startTime: profile.workSchedule?.startTime || '08:00',
      endTime: profile.workSchedule?.endTime || '16:00'
    }
  });

  useEffect(() => {
    setActiveWorkdays(profile.workSchedule?.activeWorkdays ?? [1, 2, 3, 4, 5]);
    reset({
      fullName: profile.fullName || '',
      gender: profile.gender || '',
      nisn: profile.nisn || '',
      className: profile.className || '',
      expertiseProgram: profile.expertiseProgram || '',
      birthPlaceDate: profile.birthPlaceDate || '',
      bloodType: profile.bloodType || '',
      schoolName: profile.schoolName || '',
      schoolAddress: profile.schoolAddress || '',
      studentPhone: profile.studentPhone || '',
      parentName: profile.parentName || '',
      parentAddress: profile.parentAddress || '',
      parentPhone: profile.parentPhone || '',
      companyName: profile.companyName || '',
      businessField: profile.businessField || '',
      companyAddress: profile.companyAddress || '',
      companyPhone: profile.companyPhone || '',
      companyLeaderName: profile.companyLeaderName || '',
      instructorName: profile.instructorName || '',
      teacherName: profile.teacherName || '',
      city: profile.city || '',
      pklStartDate: profile.pklStartDate || '',
      pklEndDate: profile.pklEndDate || '',
      timezone: profile.timezone || 'Asia/Jakarta',
      startTime: profile.workSchedule?.startTime || '08:00',
      endTime: profile.workSchedule?.endTime || '16:00'
    });
  }, [profile, reset]);

  const toggleDay = (dayId: number) => {
    setActiveWorkdays((prev) => {
      if (prev.includes(dayId)) {
        if (prev.length === 1) return prev; // Keep at least 1 workday
        return prev.filter((d) => d !== dayId);
      }
      return [...prev, dayId].sort((a, b) => a - b);
    });
  };

  return (
    <form
      onSubmit={handleSubmit((vals) => onSave({ ...vals, activeWorkdays }))}
      className="space-y-6"
    >
      {/* Completeness Banner */}
      <div className="minimal-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Kelengkapan Data Profil PKL</h2>
            <p className="text-xs text-zinc-400">
              Data ini mengisi identitas sampul dan header Form 1–5 secara otomatis saat ekspor.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              completeness.isComplete
                ? 'border-[#38D399]/30 bg-[#38D399]/10 text-[#38D399]'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            {completeness.isComplete ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            {completeness.percentage}% Lengkap ({completeness.filledCount}/{completeness.totalCount})
          </span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#101114]">
          <div
            className={`h-full transition-all ${
              completeness.isComplete ? 'bg-[#38D399]' : 'bg-[#6EA1FF]'
            }`}
            style={{ width: `${completeness.percentage}%` }}
          />
        </div>

        {completeness.missingFields.length > 0 && (
          <p className="mt-3 text-xs text-amber-300">
            <strong>Belum dilengkapi:</strong>{' '}
            {completeness.missingFields.map((f) => f.label).join(', ')}.
          </p>
        )}
      </div>

      {/* Section 1: Identitas Peserta & Sekolah */}
      <section className="minimal-surface p-5 sm:p-6">
        <h3 className="text-base font-semibold text-white">Identitas Peserta PKL & Sekolah</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-fullName" className="block text-xs font-semibold text-zinc-300">
              Nama Lengkap <span className="text-rose-400">*</span>
            </label>
            <input
              id="pf-fullName"
              type="text"
              {...register('fullName')}
              className="minimal-input mt-1"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-rose-400">{errors.fullName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-nisn" className="block text-xs font-semibold text-zinc-300">
                NISN / No. Identitas
              </label>
              <input
                id="pf-nisn"
                type="text"
                {...register('nisn')}
                className="minimal-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="pf-gender" className="block text-xs font-semibold text-zinc-300">
                Jenis Kelamin
              </label>
              <select
                id="pf-gender"
                {...register('gender')}
                className="minimal-input mt-1"
              >
                <option value="">-- Pilih --</option>
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="pf-class" className="block text-xs font-semibold text-zinc-300">
              Kelas
            </label>
            <input
              id="pf-class"
              type="text"
              placeholder="Contoh: XII PPLG 1"
              {...register('className')}
              className="minimal-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="pf-prog" className="block text-xs font-semibold text-zinc-300">
              Konsentrasi Keahlian
            </label>
            <input
              id="pf-prog"
              type="text"
              placeholder="Contoh: Rekayasa Perangkat Lunak"
              {...register('expertiseProgram')}
              className="minimal-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="pf-school" className="block text-xs font-semibold text-zinc-300">
              Nama Sekolah
            </label>
            <input
              id="pf-school"
              type="text"
              {...register('schoolName')}
              className="minimal-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="pf-schoolAddr" className="block text-xs font-semibold text-zinc-300">
              Alamat Sekolah
            </label>
            <input
              id="pf-schoolAddr"
              type="text"
              {...register('schoolAddress')}
              className="minimal-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="pf-ttl" className="block text-xs font-semibold text-zinc-300">
              Tempat, Tanggal Lahir (opsional)
            </label>
            <input
              id="pf-ttl"
              type="text"
              {...register('birthPlaceDate')}
              className="minimal-input mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-phone" className="block text-xs font-semibold text-zinc-300">
                Nomor HP Peserta
              </label>
              <input
                id="pf-phone"
                type="text"
                {...register('studentPhone')}
                className="minimal-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="pf-blood" className="block text-xs font-semibold text-zinc-300">
                Gol. Darah
              </label>
              <input
                id="pf-blood"
                type="text"
                placeholder="-"
                {...register('bloodType')}
                className="minimal-input mt-1"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pf-parentName" className="block text-xs font-semibold text-zinc-300">
              Nama Orang Tua / Wali (opsional)
            </label>
            <input
              id="pf-parentName"
              type="text"
              {...register('parentName')}
              className="minimal-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="pf-parentPhone" className="block text-xs font-semibold text-zinc-300">
              No. HP Orang Tua / Wali (opsional)
            </label>
            <input
              id="pf-parentPhone"
              type="text"
              {...register('parentPhone')}
              className="minimal-input mt-1"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="pf-parentAddr" className="block text-xs font-semibold text-zinc-300">
              Alamat Orang Tua / Wali (opsional)
            </label>
            <input
              id="pf-parentAddr"
              type="text"
              {...register('parentAddress')}
              className="minimal-input mt-1"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Dunia Kerja & Pembimbing */}
      <section className="minimal-surface p-5 sm:p-6">
        <h3 className="text-base font-semibold text-white">Identitas Dunia Kerja (IDUKA) & Pembimbing</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-compName" className="block text-xs font-semibold text-zinc-300">
              Nama Dunia Kerja
            </label>
            <input
              id="pf-compName"
              type="text"
              {...register('companyName')}
              className="minimal-input mt-1"
            />
          </div>
          <div>
            <label htmlFor="pf-biz" className="block text-xs font-semibold text-zinc-300">
              Bidang Usaha / Jenis Kegiatan
            </label>
            <input
              id="pf-biz"
              type="text"
              {...register('businessField')}
              className="minimal-input mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pf-compAddr" className="block text-xs font-semibold text-zinc-300">
              Alamat Dunia Kerja
            </label>
            <input
              id="pf-compAddr"
              type="text"
              {...register('companyAddress')}
              className="minimal-input mt-1"
            />
          </div>
          <div>
            <label htmlFor="pf-compPhone" className="block text-xs font-semibold text-zinc-300">
              Nomor Telepon Dunia Kerja
            </label>
            <input
              id="pf-compPhone"
              type="text"
              {...register('companyPhone')}
              className="minimal-input mt-1"
            />
          </div>
          <div>
            <label htmlFor="pf-leader" className="block text-xs font-semibold text-zinc-300">
              Nama Pimpinan Dunia Kerja
            </label>
            <input
              id="pf-leader"
              type="text"
              {...register('companyLeaderName')}
              className="minimal-input mt-1"
            />
          </div>
          <div>
            <label htmlFor="pf-instructor" className="block text-xs font-semibold text-zinc-300">
              Nama Instruktur Dunia Kerja
            </label>
            <input
              id="pf-instructor"
              type="text"
              {...register('instructorName')}
              className="minimal-input mt-1"
            />
          </div>
          <div>
            <label htmlFor="pf-teacher" className="block text-xs font-semibold text-zinc-300">
              Nama Guru Pembimbing PKL
            </label>
            <input
              id="pf-teacher"
              type="text"
              {...register('teacherName')}
              className="minimal-input mt-1"
            />
          </div>
          <div>
            <label htmlFor="pf-city" className="block text-xs font-semibold text-zinc-300">
              Kota Tempat PKL (untuk tempat tanda tangan dokumen)
            </label>
            <input
              id="pf-city"
              type="text"
              placeholder="Contoh: Bandung"
              {...register('city')}
              className="minimal-input mt-1"
            />
          </div>
        </div>
      </section>

      {/* Section 3: Periode, Zona Waktu & Jadwal Hari Kerja */}
      <section className="minimal-surface p-5 sm:p-6">
        <h3 className="text-base font-semibold text-white">Periode & Jadwal Hari Kerja PKL</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="pf-start" className="block text-xs font-semibold text-zinc-300">
              Tanggal Mulai PKL
            </label>
            <input
              id="pf-start"
              type="date"
              {...register('pklStartDate')}
              className="minimal-input mt-1"
            />
          </div>
          <div>
            <label htmlFor="pf-end" className="block text-xs font-semibold text-zinc-300">
              Tanggal Selesai PKL
            </label>
            <input
              id="pf-end"
              type="date"
              {...register('pklEndDate')}
              className="minimal-input mt-1"
            />
            {errors.pklEndDate && (
              <p className="mt-1 text-xs text-rose-400">{errors.pklEndDate.message}</p>
            )}
          </div>
          <div>
            <label htmlFor="pf-tz" className="block text-xs font-semibold text-zinc-300">
              Zona Waktu
            </label>
            <select
              id="pf-tz"
              {...register('timezone')}
              className="minimal-input mt-1"
            >
              <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
              <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
              <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
            </select>
          </div>
        </div>

        <div className="mt-4">
          <p className="text-xs font-semibold text-zinc-300">Hari Kerja PKL Aktif</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => {
              const selected = activeWorkdays.includes(day.id);
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => toggleDay(day.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? 'border-white bg-white text-zinc-950'
                      : 'border-white/10 bg-[#101114] text-zinc-400 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid max-w-sm grid-cols-2 gap-3">
          <div>
            <label htmlFor="pf-stime" className="block text-xs font-semibold text-zinc-300">
              Jam Masuk (24 jam)
            </label>
            <input
              id="pf-stime"
              type="time"
              {...register('startTime')}
              className="minimal-input mt-1"
            />
          </div>
          <div>
            <label htmlFor="pf-etime" className="block text-xs font-semibold text-zinc-300">
              Jam Pulang (24 jam)
            </label>
            <input
              id="pf-etime"
              type="time"
              {...register('endTime')}
              className="minimal-input mt-1"
            />
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="minimal-btn-primary px-5 py-2.5"
        >
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          <span>{isSaving ? 'Menyimpan Profil...' : 'Simpan Profil PKL'}</span>
        </button>
      </div>
    </form>
  );
}
