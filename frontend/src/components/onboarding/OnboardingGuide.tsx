import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, X } from 'lucide-react';
import {
  animatePanelReveal,
  animateTourSpotlightGlide,
  startPointerBob
} from '../../lib/animations';

const GUIDE_STORAGE_PREFIX = 'jurnal_pkl_guide_done_';

export function hasCompletedOnboarding(userId: string): boolean {
  if (!userId) return true;
  try {
    return window.localStorage?.getItem?.(`${GUIDE_STORAGE_PREFIX}${userId}`) === 'true';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(userId: string): void {
  if (!userId) return;
  try {
    window.localStorage?.setItem?.(`${GUIDE_STORAGE_PREFIX}${userId}`, 'true');
  } catch {
    // Ignore storage access restriction
  }
}

interface TourStep {
  title: string;
  description: string;
  targetSelectors: string[];
  pointerTag: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    title: 'Selamat Datang di Jurnal PKL Smart!',
    description:
      'Catat kegiatan PKL dengan santai lalu unduh file Word (.docx) otomatis. Ikuti penunjuk untuk mengenal fungsi tombol utama:',
    targetSelectors: ['[data-tour="quick-journal"]'],
    pointerTag: 'Mulai nulis kegiatan harian di sini'
  },
  {
    title: 'Tombol Profil PKL (Identitas & Jadwal)',
    description:
      'Menu ini menyimpan biodata Form-1, nama IDUKA, dan jadwal hari kerja PKL. Pastikan semua data lengkap agar kop dokumen terisi otomatis.',
    targetSelectors: ['[data-tour="nav-profil"]', '[data-tour="header-profil"]'],
    pointerTag: 'Profil PKL — Atur identitas & jadwal'
  },
  {
    title: 'Kotak Catatan & Generate Jurnal AI',
    description:
      'Ketik ringkas pekerjaanmu di sini, lalu klik "Generate Jurnal" untuk merapikan bahasa formal secara otomatis atau "Simpan Draf".',
    targetSelectors: ['[data-tour="quick-journal"]'],
    pointerTag: 'Isi catatan harianmu & klik Generate'
  },
  {
    title: 'Tombol Kehadiran & Catatan Form-5',
    description:
      'Klik menu Kehadiran untuk catat hadir 1-klik, dan menu Catatan Form-5 untuk memasukkan foto kegiatan ke bagian C. Pelaksanaan Kegiatan.',
    targetSelectors: ['[data-tour="nav-kehadiran"]', '[data-tour="dash-absen-link"]'],
    pointerTag: 'Kehadiran 1-Klik & Rekap Form-2/3'
  },
  {
    title: 'Tombol Download DOCX Siap Cetak',
    description:
      'Kapan saja butuh berkas resmi untuk diparaf atau dikumpulkan, klik Download DOCX untuk mengunduh bundel Word lengkap.',
    targetSelectors: ['[data-tour="download-docx"]', '[data-tour="nav-dokumen"]'],
    pointerTag: 'Unduh file Word (.docx) resmi di sini'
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

function findFirstVisibleTarget(selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    // Handle jsdom (width/height = 0) gracefully while preferring visibly laid-out targets in browsers
    if (rect.width > 0 && rect.height > 0) return el;
  }
  for (const sel of selectors) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el) return el;
  }
  return null;
}

export function OnboardingGuide({ open, userName, onClose }: OnboardingGuideProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const [pointerSide, setPointerSide] = useState<'right' | 'bottom' | 'left'>('bottom');
  const [hudBelowHeader, setHudBelowHeader] = useState(false);

  const textHudRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const pointerBadgeRef = useRef<HTMLDivElement>(null);

  const currentStep = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];

  const updateTargetGeometry = useCallback(() => {
    if (!open || !currentStep) {
      setSpotlight(null);
      return;
    }

    const el = findFirstVisibleTarget(currentStep.targetSelectors);
    if (!el) {
      setSpotlight(null);
      setHudBelowHeader(false);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      setSpotlight(null);
      return;
    }

    const nextRect: SpotlightRect = {
      top: Math.max(4, rect.top - 5),
      left: Math.max(4, rect.left - 5),
      width: rect.width + 10,
      height: rect.height + 10
    };

    setSpotlight(nextRect);

    // If the target sits inside the sticky header band, place the top-center text right below the header
    // so it NEVER covers header buttons!
    setHudBelowHeader(rect.top < 76);

    const vw = window.innerWidth || 1024;
    if (rect.left < 280 && rect.right + 250 < vw) {
      setPointerSide('right');
    } else if (rect.top < 120 && rect.right > vw - 280) {
      setPointerSide('bottom');
    } else if (rect.right > vw - 180) {
      setPointerSide('left');
    } else {
      setPointerSide('bottom');
    }

    animateTourSpotlightGlide(ringRef.current, nextRect);
  }, [currentStep, open]);

  // Auto-scroll target comfortably into view when advancing steps
  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      setSpotlight(null);
      return;
    }
    const el = findFirstVisibleTarget(currentStep.targetSelectors);
    if (el && typeof el.scrollIntoView === 'function') {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 768;
      if (rect.top < 64 || rect.bottom > vh - 40) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    animatePanelReveal(textHudRef.current);
  }, [open, stepIdx, currentStep.targetSelectors]);

  useEffect(() => {
    if (!open) return;
    updateTargetGeometry();
    const bobTween = startPointerBob(pointerBadgeRef.current);
    window.addEventListener('resize', updateTargetGeometry);
    window.addEventListener('scroll', updateTargetGeometry, true);
    return () => {
      bobTween?.kill();
      window.removeEventListener('resize', updateTargetGeometry);
      window.removeEventListener('scroll', updateTargetGeometry, true);
    };
  }, [open, updateTargetGeometry]);

  if (!open) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div
      role="region"
      aria-label="Panduan Penggunaan Jurnal PKL Smart"
      className="pointer-events-none fixed inset-0 z-50"
    >
      {/* Non-blocking highlight ring strictly around the target button (NO dark page overlay!) */}
      {spotlight && (
        <div
          ref={ringRef}
          aria-hidden="true"
          className="pointer-events-none fixed z-40 rounded-xl border-2 border-indigo-600 ring-4 ring-indigo-500/20"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height
          }}
        >
          {/* Floating directional pointer anchored beside the highlighted button */}
          <div
            ref={pointerBadgeRef}
            className={`absolute flex items-center gap-1.5 whitespace-nowrap rounded-full bg-zinc-950 px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg ${
              pointerSide === 'right'
                ? 'left-full top-1/2 ml-2.5 -translate-y-1/2'
                : pointerSide === 'left'
                  ? 'right-full top-1/2 mr-2.5 -translate-y-1/2'
                  : 'left-1/2 top-full mt-2 -translate-x-1/2'
            }`}
          >
            {pointerSide === 'right' && <ArrowLeft className="h-3.5 w-3.5 text-indigo-400" />}
            {pointerSide === 'bottom' && <ArrowUp className="h-3.5 w-3.5 text-indigo-400" />}
            {pointerSide === 'left' && <ArrowRight className="h-3.5 w-3.5 text-indigo-400" />}
            <span>{currentStep.pointerTag}</span>
          </div>
        </div>
      )}

      {/* Clean Top-Center Floating Text (NO container box blocking UI below!) */}
      <div
        className={`fixed inset-x-0 flex justify-center px-4 transition-[top] duration-200 ${
          hudBelowHeader ? 'top-[70px]' : 'top-2.5'
        }`}
      >
        <div
          ref={textHudRef}
          className="pointer-events-auto flex max-w-xl flex-col items-center text-center [text-shadow:0_1px_10px_rgba(250,250,250,0.98),0_0_2px_rgba(255,255,255,1)]"
        >
          <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-600">
            Panduan {stepIdx + 1}/{TOUR_STEPS.length}
            {isFirst && userName ? ` • Hai, ${userName}` : ''}
          </p>
          <h2 className="mt-0.5 text-sm font-bold tracking-tight text-zinc-950 sm:text-base">
            {currentStep.title}
          </h2>
          <p className="mt-0.5 max-w-lg text-xs leading-relaxed text-zinc-700">
            {currentStep.description}
          </p>

          {/* Compact inline text controls */}
          <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-3 rounded-full bg-white/80 px-3.5 py-1 backdrop-blur-sm">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 transition hover:text-zinc-950"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 transition hover:text-emerald-900"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Selesai & Mulai</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 transition hover:text-indigo-800"
              >
                <span>Lanjut</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            <span className="h-3 w-px bg-zinc-300" aria-hidden="true" />

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 transition hover:text-zinc-800"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Lewati Panduan</span>
            </button>
          </div>

          {!spotlight && (
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-zinc-400">
              <ArrowDown className="h-3 w-3" aria-hidden="true" />
              Lihat area utama di bawah
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
