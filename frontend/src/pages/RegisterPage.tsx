import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Building2,
  CalendarDays,
  Check,
  GraduationCap,
  Loader2,
  UserCheck,
  UserPlus
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { animatePageEntrance, animateWizardStep } from '../lib/animations';
import { getApiErrorMessage } from '../lib/apiClient';
import { formatIndonesianDate, getLocalIsoDate, shiftIsoDate } from '../lib/dateFormat';

const WEEKDAYS = [
  { id: 1, short: 'Sen', label: 'Senin' },
  { id: 2, short: 'Sel', label: 'Selasa' },
  { id: 3, short: 'Rab', label: 'Rabu' },
  { id: 4, short: 'Kam', label: 'Kamis' },
  { id: 5, short: 'Jum', label: 'Jumat' },
  { id: 6, short: 'Sab', label: 'Sabtu' },
  { id: 7, short: 'Min', label: 'Minggu' }
];

const WORKDAY_PRESETS: Array<{ label: string; days: number[] }> = [
  { label: 'Senin–Jumat', days: [1, 2, 3, 4, 5] },
  { label: 'Senin–Sabtu', days: [1, 2, 3, 4, 5, 6] },
  { label: 'Selasa–Sabtu', days: [2, 3, 4, 5, 6] }
];

const WIZARD_STEPS = [
  { id: 0, title: 'Akun & Biodata', icon: UserCheck },
  { id: 1, title: 'Sekolah & Wali', icon: GraduationCap },
  { id: 2, title: 'Tempat PKL', icon: Building2 },
  { id: 3, title: 'Hari Mulai & Jadwal', icon: CalendarDays }
] as const;

const registerSchema = z
  .object({
    // Step 1: Akun & Biodata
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
    password: z.string().min(8, 'Password minimal 8 karakter'),
    confirmPassword: z.string().min(1, 'Konfirmasi password wajib diisi'),
    nisn: z.string().trim().min(4, 'NISN / Nomor identitas peserta wajib diisi'),
    gender: z.enum(['L', 'P'], { message: 'Pilih jenis kelamin' }),
    studentPhone: z.string().trim().min(6, 'Nomor HP peserta wajib diisi'),
    birthPlaceDate: z.string().trim().optional(),
    bloodType: z.string().trim().optional(),

    // Step 2: Sekolah & Orang Tua
    schoolName: z.string().trim().min(3, 'Nama sekolah wajib diisi'),
    className: z.string().trim().min(2, 'Kelas wajib diisi'),
    expertiseProgram: z.string().trim().min(2, 'Konsentrasi keahlian wajib diisi'),
    schoolAddress: z.string().trim().min(5, 'Alamat sekolah wajib diisi'),
    parentName: z.string().trim().optional(),
    parentPhone: z.string().trim().optional(),
    parentAddress: z.string().trim().optional(),

    // Step 3: Tempat PKL (IDUKA) & Pembimbing
    companyName: z.string().trim().min(2, 'Nama dunia kerja / IDUKA wajib diisi'),
    businessField: z.string().trim().min(2, 'Bidang usaha / jenis kegiatan wajib diisi'),
    companyAddress: z.string().trim().min(5, 'Alamat dunia kerja wajib diisi'),
    companyPhone: z.string().trim().min(5, 'Nomor telepon dunia kerja wajib diisi'),
    city: z.string().trim().min(2, 'Kota tempat PKL wajib diisi'),
    companyLeaderName: z.string().trim().optional(),
    instructorName: z.string().trim().min(2, 'Nama instruktur dunia kerja wajib diisi'),
    teacherName: z.string().trim().min(2, 'Nama guru pembimbing PKL wajib diisi'),

    // Step 4: Hari Pertama & Jadwal Kerja
    pklStartDate: z.string().min(10, 'Pilih tanggal hari pertama hadir PKL'),
    pklEndDate: z.string().min(10, 'Pilih tanggal selesai PKL'),
    timezone: z.string().min(3),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Format jam mulai HH:mm'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Format jam selesai HH:mm')
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Konfirmasi password tidak cocok',
    path: ['confirmPassword']
  })
  .refine((d) => !d.pklStartDate || !d.pklEndDate || d.pklStartDate <= d.pklEndDate, {
    message: 'Tanggal selesai PKL tidak boleh sebelum tanggal mulai PKL',
    path: ['pklEndDate']
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

const STEP_FIELDS: Record<number, Array<keyof RegisterFormValues>> = {
  0: ['name', 'email', 'username', 'password', 'confirmPassword', 'nisn', 'gender', 'studentPhone'],
  1: ['schoolName', 'className', 'expertiseProgram', 'schoolAddress'],
  2: [
    'companyName',
    'businessField',
    'companyAddress',
    'companyPhone',
    'city',
    'instructorName',
    'teacherName'
  ],
  3: ['pklStartDate', 'pklEndDate', 'timezone', 'startTime', 'endTime']
};

export function RegisterPage() {
  const { isAuthenticated, register: registerUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const todayIso = getLocalIsoDate();
  const pageRef = useRef<HTMLDivElement>(null);
  const stepPanelRef = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState(0);
  const [stepDir, setStepDir] = useState<1 | -1>(1);
  const [activeWorkdays, setActiveWorkdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [workdaysError, setWorkdaysError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: {
      gender: 'L',
      bloodType: '-',
      pklStartDate: todayIso,
      pklEndDate: shiftIsoDate(todayIso, 90),
      timezone: 'Asia/Jakarta',
      startTime: '08:00',
      endTime: '16:00'
    }
  });

  const watchedStartDate = watch('pklStartDate');

  useEffect(() => {
    animatePageEntrance(pageRef.current);
  }, []);

  useEffect(() => {
    animateWizardStep(stepPanelRef.current, stepDir);
  }, [step, stepDir]);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const toggleDay = (dayId: number) => {
    setWorkdaysError(null);
    setActiveWorkdays((prev) => {
      if (prev.includes(dayId)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== dayId);
      }
      return [...prev, dayId].sort((a, b) => a - b);
    });
  };

  const handleNextStep = async () => {
    const fields = STEP_FIELDS[step];
    const valid = await trigger(fields);
    if (!valid) return;
    setStepDir(1);
    setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1));
  };

  const handlePrevStep = () => {
    setStepDir(-1);
    setStep((s) => Math.max(0, s - 1));
  };

  const onSubmit = async (values: RegisterFormValues) => {
    if (activeWorkdays.length === 0) {
      setWorkdaysError('Pilih minimal satu hari kerja PKL.');
      return;
    }
    setServerError(null);
    try {
      await registerUser({
        name: values.name,
        email: values.email,
        username: values.username || undefined,
        password: values.password,
        gender: values.gender,
        nisn: values.nisn,
        className: values.className,
        expertiseProgram: values.expertiseProgram,
        birthPlaceDate: values.birthPlaceDate || undefined,
        bloodType: values.bloodType || '-',
        schoolName: values.schoolName,
        schoolAddress: values.schoolAddress,
        studentPhone: values.studentPhone,
        parentName: values.parentName || undefined,
        parentAddress: values.parentAddress || undefined,
        parentPhone: values.parentPhone || undefined,
        companyName: values.companyName,
        businessField: values.businessField,
        companyAddress: values.companyAddress,
        companyPhone: values.companyPhone,
        companyLeaderName: values.companyLeaderName || undefined,
        instructorName: values.instructorName,
        teacherName: values.teacherName,
        city: values.city,
        pklStartDate: values.pklStartDate,
        pklEndDate: values.pklEndDate,
        timezone: values.timezone,
        activeWorkdays,
        startTime: values.startTime,
        endTime: values.endTime
      });
      toast.success('Pendaftaran berhasil! Seluruh profil PKL & jadwalmu sudah 100% siap.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Pendaftaran gagal. Silakan periksa data Anda.'));
    }
  };

  return (
    <div
      ref={pageRef}
      className="flex min-h-screen flex-col justify-center bg-[#FAFAFA] px-4 py-8 sm:px-6"
    >
      <div className="mx-auto w-full max-w-2xl">
        {/* Header */}
        <div data-gsap-stagger className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-900 text-white shadow-sm">
            <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-950">
            Lengkapi Profil & Daftar Akun PKL
          </h1>
          <p className="mt-1.5 max-w-md text-sm text-zinc-500">
            Isi biodata & jadwal PKL satu kali saat mendaftar agar seluruh Sampul & Form DOCX langsung terisi otomatis.
          </p>
        </div>

        {/* Stepper Track */}
        <div
          data-gsap-stagger
          className="mt-6 grid grid-cols-4 gap-2"
          aria-label="Tahapan pendaftaran profil lengkap"
        >
          {WIZARD_STEPS.map((st, idx) => {
            const StepIcon = st.icon;
            const done = idx < step;
            const active = idx === step;
            return (
              <button
                key={st.id}
                type="button"
                disabled={idx > step}
                onClick={() => {
                  if (idx < step) {
                    setStepDir(-1);
                    setStep(idx);
                  }
                }}
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition ${
                  active
                    ? 'border-zinc-900 bg-white text-zinc-950 shadow-sm'
                    : done
                      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-50'
                      : 'border-zinc-200/70 bg-white/50 text-zinc-400 cursor-default'
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${
                    active
                      ? 'bg-zinc-900 text-white'
                      : done
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-100 text-zinc-500'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : <StepIcon className="h-3.5 w-3.5" />}
                </span>
                <span className="text-[11px] font-medium leading-tight">{st.title}</span>
              </button>
            );
          })}
        </div>

        {/* Main Card */}
        <div data-gsap-stagger className="minimal-surface mt-4 p-6 sm:p-8">
          {serverError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div ref={stepPanelRef}>
              {step === 0 && (
                <div className="space-y-4">
                  <div className="border-b border-zinc-100 pb-3">
                    <h2 className="text-base font-semibold text-zinc-950">
                      1. Akun & Biodata Peserta PKL
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Digunakan untuk login dan mengisi identitas peserta di Form-1 DOCX.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="reg-name" className="block text-xs font-medium text-zinc-700">
                        Nama Lengkap <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        placeholder="Contoh: Rania Permata"
                        {...register('name')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.name && (
                        <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-email" className="block text-xs font-medium text-zinc-700">
                        Email <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        placeholder="nama@email.com"
                        {...register('email')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.email && (
                        <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-username" className="block text-xs font-medium text-zinc-700">
                        Username (opsional)
                      </label>
                      <input
                        id="reg-username"
                        type="text"
                        placeholder="rania.pkl"
                        {...register('username')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.username && (
                        <p className="mt-1 text-xs text-rose-600">{errors.username.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-nisn" className="block text-xs font-medium text-zinc-700">
                        NISN / Nomor Identitas <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-nisn"
                        type="text"
                        placeholder="0089123456"
                        {...register('nisn')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.nisn && (
                        <p className="mt-1 text-xs text-rose-600">{errors.nisn.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-gender" className="block text-xs font-medium text-zinc-700">
                        Jenis Kelamin <span className="text-rose-500">*</span>
                      </label>
                      <select
                        id="reg-gender"
                        {...register('gender')}
                        className="minimal-input mt-1.5 bg-white"
                      >
                        <option value="L">Laki-laki (L)</option>
                        <option value="P">Perempuan (P)</option>
                      </select>
                      {errors.gender && (
                        <p className="mt-1 text-xs text-rose-600">{errors.gender.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-phone" className="block text-xs font-medium text-zinc-700">
                        Nomor HP Peserta <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-phone"
                        type="text"
                        placeholder="+62 812-3456-7890"
                        {...register('studentPhone')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.studentPhone && (
                        <p className="mt-1 text-xs text-rose-600">{errors.studentPhone.message}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="reg-ttl" className="block text-xs font-medium text-zinc-700">
                          Tempat, Tgl Lahir
                        </label>
                        <input
                          id="reg-ttl"
                          type="text"
                          placeholder="Bandung, 10 Mei 2009"
                          {...register('birthPlaceDate')}
                          className="minimal-input mt-1.5"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-blood" className="block text-xs font-medium text-zinc-700">
                          Gol. Darah
                        </label>
                        <input
                          id="reg-blood"
                          type="text"
                          placeholder="-"
                          {...register('bloodType')}
                          className="minimal-input mt-1.5"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-password" className="block text-xs font-medium text-zinc-700">
                        Password <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-password"
                        type="password"
                        placeholder="Minimal 8 karakter"
                        {...register('password')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.password && (
                        <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-confirm-password"
                        className="block text-xs font-medium text-zinc-700"
                      >
                        Konfirmasi Password <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-confirm-password"
                        type="password"
                        placeholder="Ulangi password"
                        {...register('confirmPassword')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.confirmPassword && (
                        <p className="mt-1 text-xs text-rose-600">
                          {errors.confirmPassword.message}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <div className="border-b border-zinc-100 pb-3">
                    <h2 className="text-base font-semibold text-zinc-950">
                      2. Data Sekolah & Orang Tua / Wali
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Mengisi bagian Identitas Peserta PKL pada lembar Form-1 secara lengkap.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="reg-school" className="block text-xs font-medium text-zinc-700">
                        Nama Sekolah <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-school"
                        type="text"
                        placeholder="Contoh: SMK Negeri 2 Purwakarta"
                        {...register('schoolName')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.schoolName && (
                        <p className="mt-1 text-xs text-rose-600">{errors.schoolName.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-class" className="block text-xs font-medium text-zinc-700">
                        Kelas <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-class"
                        type="text"
                        placeholder="Contoh: XII PPLG 1"
                        {...register('className')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.className && (
                        <p className="mt-1 text-xs text-rose-600">{errors.className.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-program" className="block text-xs font-medium text-zinc-700">
                        Konsentrasi Keahlian <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-program"
                        type="text"
                        placeholder="Contoh: Rekayasa Perangkat Lunak"
                        {...register('expertiseProgram')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.expertiseProgram && (
                        <p className="mt-1 text-xs text-rose-600">
                          {errors.expertiseProgram.message}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="reg-school-addr"
                        className="block text-xs font-medium text-zinc-700"
                      >
                        Alamat Sekolah <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-school-addr"
                        type="text"
                        placeholder="Contoh: Jl. Pendidikan No. 45, Bandung"
                        {...register('schoolAddress')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.schoolAddress && (
                        <p className="mt-1 text-xs text-rose-600">{errors.schoolAddress.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-parent" className="block text-xs font-medium text-zinc-700">
                        Nama Orang Tua / Wali
                      </label>
                      <input
                        id="reg-parent"
                        type="text"
                        placeholder="Nama orang tua / wali"
                        {...register('parentName')}
                        className="minimal-input mt-1.5"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-parent-phone"
                        className="block text-xs font-medium text-zinc-700"
                      >
                        No. HP Orang Tua / Wali
                      </label>
                      <input
                        id="reg-parent-phone"
                        type="text"
                        placeholder="+62 813-xxxx-xxxx"
                        {...register('parentPhone')}
                        className="minimal-input mt-1.5"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="reg-parent-addr"
                        className="block text-xs font-medium text-zinc-700"
                      >
                        Alamat Orang Tua / Wali
                      </label>
                      <input
                        id="reg-parent-addr"
                        type="text"
                        placeholder="Alamat tempat tinggal orang tua / wali"
                        {...register('parentAddress')}
                        className="minimal-input mt-1.5"
                      />
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="border-b border-zinc-100 pb-3">
                    <h2 className="text-base font-semibold text-zinc-950">
                      3. Tempat PKL (IDUKA) & Pembimbing
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Melengkapi Identitas Dunia Kerja, kop Form 2–5, dan area tanda tangan.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-company" className="block text-xs font-medium text-zinc-700">
                        Nama Dunia Kerja (IDUKA) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-company"
                        type="text"
                        placeholder="Contoh: PT Sinar Digital"
                        {...register('companyName')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.companyName && (
                        <p className="mt-1 text-xs text-rose-600">{errors.companyName.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-biz" className="block text-xs font-medium text-zinc-700">
                        Bidang Usaha / Jenis Kegiatan <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-biz"
                        type="text"
                        placeholder="Contoh: Pengembangan Perangkat Lunak"
                        {...register('businessField')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.businessField && (
                        <p className="mt-1 text-xs text-rose-600">{errors.businessField.message}</p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="reg-company-addr"
                        className="block text-xs font-medium text-zinc-700"
                      >
                        Alamat Dunia Kerja <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-company-addr"
                        type="text"
                        placeholder="Contoh: Jl. Asia Afrika No. 88, Bandung"
                        {...register('companyAddress')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.companyAddress && (
                        <p className="mt-1 text-xs text-rose-600">{errors.companyAddress.message}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-company-phone"
                        className="block text-xs font-medium text-zinc-700"
                      >
                        Nomor Telepon IDUKA <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-company-phone"
                        type="text"
                        placeholder="+62 22-420-8899"
                        {...register('companyPhone')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.companyPhone && (
                        <p className="mt-1 text-xs text-rose-600">{errors.companyPhone.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-city" className="block text-xs font-medium text-zinc-700">
                        Kota Tempat PKL <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-city"
                        type="text"
                        placeholder="Contoh: Purwakarta / Bandung"
                        {...register('city')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.city && (
                        <p className="mt-1 text-xs text-rose-600">{errors.city.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-leader" className="block text-xs font-medium text-zinc-700">
                        Nama Pimpinan Dunia Kerja
                      </label>
                      <input
                        id="reg-leader"
                        type="text"
                        placeholder="Nama pimpinan IDUKA"
                        {...register('companyLeaderName')}
                        className="minimal-input mt-1.5"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-instructor"
                        className="block text-xs font-medium text-zinc-700"
                      >
                        Nama Instruktur Dunia Kerja <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-instructor"
                        type="text"
                        placeholder="Nama pembimbing lapangan"
                        {...register('instructorName')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.instructorName && (
                        <p className="mt-1 text-xs text-rose-600">{errors.instructorName.message}</p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="reg-teacher" className="block text-xs font-medium text-zinc-700">
                        Nama Guru Pembimbing PKL <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-teacher"
                        type="text"
                        placeholder="Nama guru pembimbing dari sekolah"
                        {...register('teacherName')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.teacherName && (
                        <p className="mt-1 text-xs text-rose-600">{errors.teacherName.message}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <div className="border-b border-zinc-100 pb-3">
                    <h2 className="text-base font-semibold text-zinc-950">
                      4. Hari Pertama Hadir & Jadwal Kerja PKL
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Tanggal mulai PKL tidak harus tanggal 1 — tentukan hari pertama masuk dan hari kerja sesuai aturan tempat PKL-mu.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-pkl-start"
                        className="block text-xs font-medium text-zinc-700"
                      >
                        Tanggal Hari Pertama Masuk PKL <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-pkl-start"
                        type="date"
                        {...register('pklStartDate')}
                        className="minimal-input mt-1.5"
                      />
                      {watchedStartDate && (
                        <p className="mt-1 text-[11px] font-medium text-indigo-600">
                          Mulai aktif: {formatIndonesianDate(watchedStartDate, true)}
                        </p>
                      )}
                      {errors.pklStartDate && (
                        <p className="mt-1 text-xs text-rose-600">{errors.pklStartDate.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-pkl-end" className="block text-xs font-medium text-zinc-700">
                        Perkiraan Tanggal Selesai PKL <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="reg-pkl-end"
                        type="date"
                        {...register('pklEndDate')}
                        className="minimal-input mt-1.5"
                      />
                      {errors.pklEndDate && (
                        <p className="mt-1 text-xs text-rose-600">{errors.pklEndDate.message}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-zinc-700">
                        Pilih Hari Kerja di Tempat PKL <span className="text-rose-500">*</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {WORKDAY_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setWorkdaysError(null);
                              setActiveWorkdays(preset.days);
                            }}
                            className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-2.5 grid grid-cols-7 gap-1.5">
                      {WEEKDAYS.map((day) => {
                        const selected = activeWorkdays.includes(day.id);
                        return (
                          <button
                            key={day.id}
                            type="button"
                            aria-pressed={selected}
                            aria-label={`Hari kerja ${day.label}`}
                            onClick={() => toggleDay(day.id)}
                            className={`rounded-xl border py-2 text-xs font-medium transition ${
                              selected
                                ? 'border-zinc-900 bg-zinc-900 text-white'
                                : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50'
                            }`}
                          >
                            {day.short}
                          </button>
                        );
                      })}
                    </div>
                    {workdaysError && (
                      <p className="mt-1 text-xs text-rose-600">{workdaysError}</p>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="reg-stime" className="block text-xs font-medium text-zinc-700">
                        Jam Masuk (24 jam)
                      </label>
                      <input
                        id="reg-stime"
                        type="time"
                        {...register('startTime')}
                        className="minimal-input mt-1.5"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-etime" className="block text-xs font-medium text-zinc-700">
                        Jam Pulang (24 jam)
                      </label>
                      <input
                        id="reg-etime"
                        type="time"
                        {...register('endTime')}
                        className="minimal-input mt-1.5"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-tz" className="block text-xs font-medium text-zinc-700">
                        Zona Waktu
                      </label>
                      <select
                        id="reg-tz"
                        {...register('timezone')}
                        className="minimal-input mt-1.5 bg-white"
                      >
                        <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                        <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                        <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Controls */}
            <div className="mt-7 flex items-center justify-between gap-3 border-t border-zinc-100 pt-5">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="minimal-btn-secondary"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </button>
              ) : (
                <span className="text-xs text-zinc-400">Langkah 1 dari 4</span>
              )}

              {step < WIZARD_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => void handleNextStep()}
                  className="minimal-btn-primary"
                >
                  <span>Lanjut</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="minimal-btn-primary bg-indigo-600 hover:bg-indigo-700"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Menyimpan Profil & Akun...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>Selesai & Buat Akun</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </form>

          <p className="mt-6 text-center text-sm text-zinc-500">
            Sudah memiliki akun?{' '}
            <Link to="/login" className="font-semibold text-zinc-900 underline-offset-4 hover:underline">
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
