import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  Sparkles,
  UserCheck,
  X
} from 'lucide-react';

const GUIDE_STORAGE_PREFIX = 'jurnal_pkl_guide_done_';

export function hasCompletedOnboarding(userId: string): boolean {
  if (!userId) return true;
  try {
    return window.localStorage?.getItem(`${GUIDE_STORAGE_PREFIX}${userId}`) === 'true';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(userId: string): void {
  if (!userId) return;
  try {
    window.localStorage?.setItem(`${GUIDE_STORAGE_PREFIX}${userId}`, 'true');
  } catch {
    // Ignore storage access restriction
  }
}

interface TourStep {
  title: string;
  description: string;
  tip: string;
  targetSelector: string | null;
  icon: typeof BookOpenCheck;
}

const TOUR_STEPS: TourStep[] = [
  {
    title: 'Selamat Datang di Jurnal PKL Smart!',
    description:
      'Aplikasi ini dibuat khusus agar kamu tidak perlu repot mengetik dan merapikan tabel manual di Microsoft Word. Cukup catat singkat kegiatanmu, lalu unduh file Word (.docx) resmi kapan saja!',
    tip: 'Ikuti panduan singkat 4 tombol utama ini agar langsung mahir.',
    targetSelector: null,
    icon: BookOpenCheck
  },
  {
    title: '1. Isi Identitas PKL Cukup Sekali',
    description:
      'Klik menu Profil PKL untuk mengisi Nama, NISN, Kelas, Sekolah, dan Tempat PKL satu kali saja. Semua halaman Sampul & Form 1–5 di file DOCX akan terisi otomatis.',
    tip: 'Setelah tersimpan, identitas tidak perlu diketik ulang di setiap dokumen.',
    targetSelector: '[data-tour="nav-profil"]',
    icon: UserCheck
  },
  {
    title: '2. Ketik Singkat & Rapikan Kalimat Otomatis',
    description:
      'Tulis kegiatan harianmu dengan bahasa santai di kotak jurnal, lalu klik tombol Generate / Rapikan dengan AI atau Simpan Draf. Kalimat jurnal formal langsung tersusun rapi.',
    tip: 'Kamu selalu bisa mengedit kembali hasil AI sesuai pekerjaan aslimu.',
    targetSelector: '[data-tour="quick-journal"]',
    icon: Sparkles
  },
  {
    title: '3. Klik Absen Hadir & Catatan Foto Form-5',
    description:
      'Isi daftar hadir cukup dengan 1 klik (Hadir / Izin / Sakit) di menu Kehadiran, dan gabungkan kegiatan harian beserta foto bukti di menu Catatan Form-5 tanpa ketik ulang.',
    tip: 'Salah pilih tanggal atau status absen? Langsung ubah kapan saja.',
    targetSelector: '[data-tour="nav-kehadiran"]',
    icon: ClipboardCheck
  },
  {
    title: '4. Download File Word (.docx) Siap Cetak!',
    description:
      'Kapan pun jurnal mau diparaf atau dikumpulkan, klik tombol Download DOCX. File Word resmi lengkap dengan tabel rapi siap dibuka di Microsoft Word atau langsung diprint!',
    tip: 'Kamu dapat membuka panduan ini kembali lewat tombol "Panduan" di bagian atas.',
    targetSelector: '[data-tour="download-docx"]',
    icon: FileDown
  }
];

interface OnboardingGuideProps {
  open: boolean;
  userName?: string;
  onClose: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function OnboardingGuide({ open, userName, onClose }: OnboardingGuideProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);

  const currentStep = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];

  const updateSpotlight = useCallback(() => {
    if (!open || !currentStep?.targetSelector) {
      setSpotlight(null);
      return;
    }
    const el = document.querySelector(currentStep.targetSelector);
    if (!el) {
      setSpotlight(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      setSpotlight(null);
      return;
    }
    setSpotlight({
      top: Math.max(4, rect.top - 4),
      left: Math.max(4, rect.left - 4),
      width: rect.width + 8,
      height: rect.height + 8
    });
  }, [currentStep, open]);

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      setSpotlight(null);
      return;
    }
    updateSpotlight();
    window.addEventListener('resize', updateSpotlight);
    window.addEventListener('scroll', updateSpotlight, true);
    return () => {
      window.removeEventListener('resize', updateSpotlight);
      window.removeEventListener('scroll', updateSpotlight, true);
    };
  }, [open, updateSpotlight]);

  if (!open) return null;

  const Icon = currentStep.icon;
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;
  const progressPct = Math.round(((stepIdx + 1) / TOUR_STEPS.length) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Penggunaan Jurnal PKL Smart"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Dark backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Visual spotlight highlight around active button/menu when visible */}
      {spotlight && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 rounded-xl bg-white/10 ring-4 ring-indigo-400 transition-all duration-200"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.45)'
          }}
        />
      )}

      {/* Interactive Guide Card */}
      <div className="relative z-[60] w-full max-w-lg rounded-2xl border border-indigo-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                Langkah {stepIdx + 1} dari {TOUR_STEPS.length}
              </span>
              <h2 className="mt-1 text-lg font-bold text-slate-900">{currentStep.title}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Progress bar */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-4 space-y-3">
          {isFirst && userName && (
            <p className="text-sm font-medium text-indigo-700">Hai, {userName}!</p>
          )}
          <p className="text-sm leading-relaxed text-slate-700">{currentStep.description}</p>
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-900">
            <strong>Tips:</strong> {currentStep.tip}
          </div>
        </div>

        {/* Step dots */}
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStepIdx(idx)}
              aria-label={`Ke langkah ${idx + 1}`}
              className={`h-2 rounded-full transition-all ${
                idx === stepIdx ? 'w-6 bg-indigo-600' : 'w-2 bg-slate-200 hover:bg-slate-300'
              }`}
            />
          ))}
        </div>

        {/* Footer controls */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            Lewati Panduan
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Sebelumnya
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Mulai Gunakan Aplikasi
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                Lanjut
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
