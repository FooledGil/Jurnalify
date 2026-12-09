import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Check, CheckCircle2, X } from 'lucide-react';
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
  sectionLabel: string;
  description: string;
  details: string[];
  targetSelectors: string[];
  pointerTag: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    sectionLabel: 'Header & Jadwal Hari Ini',
    title: 'Status Jadwal Kerja & Pengingat Jurnal Harian',
    description:
      'Bagian atas ini langsung memberi tahu apakah hari ini termasuk Hari Kerja PKL atau Hari Libur sesuai jadwal yang kamu atur saat mendaftar, beserta jam kerja dan jumlah jurnal kerja yang belum lengkap.',
    details: [
      'Jadwal dihitung otomatis dari tanggal mulai masuk PKL (pklStartDate) dan hari kerja pilihan tempat PKL.',
      'Jika ada hari kerja sebelumnya yang terlewat, notifikasi pengingat muncul di kanan atas agar cepat dilengkapi.'
    ],
    targetSelectors: ['[data-tour="dash-header"]'],
    pointerTag: 'Pantau status jadwal & pengingat di sini'
  },
  {
    sectionLabel: 'Formulir Catatan Cepat Harian',
    title: 'Isi Kegiatan Harian Langsung (Tanpa Ketik Ulang di Word)',
    description:
      'Pusat pengisian aktivitas harian! Masukkan Judul Kegiatan, Unit Kerja/Bagian, dan catatan pekerjaan yang benar-benar kamu lakukan hari ini. Kamu bisa memilih Template Kegiatan atau Proyek Aktif sebagai acuan cepat.',
    details: [
      'Klik "Simpan Draf" untuk menyimpan sementara, atau "Simpan & Selesaikan Jurnal" jika catatan sudah final.',
      'Semua isianmu di sini langsung menyusun baris kronologis Nomor, Hari/Tanggal, Unit Kerja, dan Catatan pada Form-4 DOCX.'
    ],
    targetSelectors: ['[data-tour="quick-journal"]'],
    pointerTag: 'Section Catat Jurnal Harian'
  },
  {
    sectionLabel: 'Menu Profil PKL (Form-1)',
    title: 'Identitas Peserta, IDUKA, Pembimbing & Jadwal Kerja',
    description:
      'Halaman Profil PKL menyimpan seluruh biodata resmi Form-1 seperti NISN, sekolah, konsentrasi keahlian, pimpinan & alamat tempat PKL, instruktur, guru pembimbing, serta hari pertama mulai PKL dan hari kerja aktif.',
    details: [
      'Seluruh data identitas ini otomatis mengisi Sampul dan Form-1 file Microsoft Word secara konsisten.',
      'Mengubah hari mulai (pklStartDate) atau hari kerja di Pengaturan akan menyesuaikan kalender dan daftar hadir.'
    ],
    targetSelectors: [
      '[data-tour="nav-profil"]',
      '[data-tour="dash-profil-card"]',
      '[data-tour="header-profil"]'
    ],
    pointerTag: 'Atur biodata & jadwal di Profil PKL'
  },
  {
    sectionLabel: 'Menu Kehadiran (Form-2 & Form-3)',
    title: 'Absen 1-Klik: Hadir, Sakit, atau Izin Secara Eksplisit',
    description:
      'Mengisi jurnal TIDAK otomatis menandai kehadiran. Buka menu Kehadiran setiap hari kerja untuk mencatat status Hadir, Sakit, atau Izin secara langsung pada tanggal yang diinginkan.',
    details: [
      'Daftar tanggal aktif & status kehadiran otomatis mencetak lembar Daftar Hadir Form-2 (kolom Paraf tetap kosong).',
      'Total Hadir, Sakit, Izin Tertulis, dan Tanpa Keterangan langsung dijumlahkan pada tabel Rekapitulasi Form-3.'
    ],
    targetSelectors: [
      '[data-tour="nav-kehadiran"]',
      '[data-tour="dash-absen-card"]',
      '[data-tour="dash-absen-link"]'
    ],
    pointerTag: 'Catat absensi harian di sini'
  },
  {
    sectionLabel: 'Menu Catatan Kegiatan (Form-5)',
    title: 'Laporan Terperinci & Penyematan Foto di Bagian C',
    description:
      'Gunakan menu Catatan Form-5 untuk membuat laporan kegiatan terperinci. Cukup pilih aktivitas harian yang sudah tercatat sehingga Nama Kegiatan, Agenda, Pelaksanaan, Hasil, dan foto bukti terisi otomatis.',
    details: [
      'Seluruh foto lampiran ditempatkan rapi ke dalam kotak C. Pelaksanaan Kegiatan pada dokumen Word.',
      'Kotak D. Catatan Instruktur otomatis dibiarkan kosong agar bisa ditulisi atau diparaf pembimbing IDUKA.'
    ],
    targetSelectors: ['[data-tour="nav-catatan"]', '[data-tour="nav-jurnal"]'],
    pointerTag: 'Kelola foto Form-5 Bagian C di sini'
  },
  {
    sectionLabel: 'Ekspor Resmi Word & PDF',
    title: 'Download Dokumen PKL Siap Cetak Dalam 1 Klik',
    description:
      'Kapan pun laporan mingguan atau bulanan dibutuhkan, tekan Download DOCX Bulan Ini atau buka halaman Download DOCX untuk mengatur rentang tanggal, melihat preview isi formulir, dan mengunduh file .docx atau .pdf.',
    details: [
      'Tersedia pilihan cetak per formulir (Form-1 s.d. Form-5) maupun Bundel Lengkap sekaligus.',
      'Struktur tabel biru sekolah, pembagian halaman lanjutan, dan kolom tanda tangan dijaga tetap rapi.'
    ],
    targetSelectors: [
      '[data-tour="download-docx-card"]',
      '[data-tour="download-docx"]',
      '[data-tour="nav-dokumen"]'
    ],
    pointerTag: 'Unduh file Word (.docx) otomatis di sini'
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
  const [hudPlacement, setHudPlacement] = useState<'top' | 'bottom'>('top');

  const textHudRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const pointerBadgeRef = useRef<HTMLDivElement>(null);
  const lastStepAnimatedRef = useRef<number>(-1);

  const currentStep = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];

  const syncGeometry = useCallback(
    (animateGlide: boolean) => {
      if (!open || !currentStep) {
        setSpotlight(null);
        return;
      }

      const el = findFirstVisibleTarget(currentStep.targetSelectors);
      if (!el) {
        setSpotlight(null);
        setHudPlacement('top');
        return;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        setSpotlight(null);
        setHudPlacement('top');
        return;
      }

      const pad = 8;
      const nextRect: SpotlightRect = {
        top: Math.max(4, rect.top - pad),
        left: Math.max(4, rect.left - pad),
        width: rect.width + pad * 2,
        height: rect.height + pad * 2
      };

      setSpotlight(nextRect);

      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;

      // Determine where the detailed explanation text sits cleanly without overlapping the bright cutout
      const hudWidthHalf = Math.min(360, vw * 0.45);
      const hudLeft = vw / 2 - hudWidthHalf;
      const hudRight = vw / 2 + hudWidthHalf;
      const overlapsCenterHoriz =
        nextRect.left < hudRight && nextRect.left + nextRect.width > hudLeft;

      const spaceAbove = nextRect.top;
      const spaceBelow = vh - (nextRect.top + nextRect.height);

      if (nextRect.top < 245 && overlapsCenterHoriz && spaceBelow >= spaceAbove) {
        setHudPlacement('bottom');
      } else {
        setHudPlacement('top');
      }

      if (nextRect.left < 280 && nextRect.left + nextRect.width + 250 < vw) {
        setPointerSide('right');
      } else if (nextRect.left + nextRect.width > vw - 180) {
        setPointerSide('left');
      } else {
        setPointerSide('bottom');
      }

      if (animateGlide && ringRef.current) {
        animateTourSpotlightGlide(ringRef.current, nextRect);
      }
    },
    [currentStep, open]
  );

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      setSpotlight(null);
      lastStepAnimatedRef.current = -1;
      return;
    }

    const el = findFirstVisibleTarget(currentStep.targetSelectors);
    if (el && typeof el.scrollIntoView === 'function') {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 768;
      if (rect.top < 56 || rect.bottom > vh - 36) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    const shouldGlide = lastStepAnimatedRef.current !== stepIdx;
    lastStepAnimatedRef.current = stepIdx;
    syncGeometry(shouldGlide);
    animatePanelReveal(textHudRef.current);

    // Re-sync after smooth scroll settles
    const settleTimer = window.setTimeout(() => {
      syncGeometry(false);
    }, 280);

    return () => window.clearTimeout(settleTimer);
  }, [open, stepIdx, currentStep.targetSelectors, syncGeometry]);

  useEffect(() => {
    if (!open) return;
    const handleViewportChange = () => syncGeometry(false);
    const bobTween = startPointerBob(pointerBadgeRef.current);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      bobTween?.kill();
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, syncGeometry]);

  if (!open) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div
      role="region"
      aria-label="Panduan Penggunaan Jurnal PKL Smart"
      className="pointer-events-none fixed inset-0 z-50"
    >
      {spotlight ? (
        /* Darkens 100% of screen EXCEPT the targeted section cutout */
        <div
          ref={ringRef}
          data-testid="guide-spotlight"
          aria-hidden="true"
          className="pointer-events-none fixed z-40 rounded-2xl border-2 border-indigo-400 ring-4 ring-indigo-500/25"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
            boxShadow: '0 0 0 9999px rgba(9, 9, 11, 0.80)'
          }}
        >
          {/* Floating directional pointer anchored beside the illuminated section */}
          <div
            ref={pointerBadgeRef}
            className={`absolute flex items-center gap-1.5 whitespace-nowrap rounded-full border border-indigo-400/50 bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-xl ${
              pointerSide === 'right'
                ? 'left-full top-1/2 ml-3 -translate-y-1/2'
                : pointerSide === 'left'
                  ? 'right-full top-1/2 mr-3 -translate-y-1/2'
                  : 'left-1/2 top-full mt-2.5 -translate-x-1/2'
            }`}
          >
            {pointerSide === 'right' && <ArrowLeft className="h-3.5 w-3.5" />}
            {pointerSide === 'bottom' && <ArrowUp className="h-3.5 w-3.5" />}
            {pointerSide === 'left' && <ArrowRight className="h-3.5 w-3.5" />}
            <span>{currentStep.pointerTag}</span>
          </div>
        </div>
      ) : (
        /* Fallback full-screen dark backdrop when no DOM rect is laid out */
        <div
          data-testid="guide-backdrop"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 bg-zinc-950/80 transition-opacity"
        />
      )}

      {/* Detailed Unboxed Floating Explanation Text placed clearly away from the bright section */}
      <div
        className={`fixed inset-x-0 z-50 flex justify-center px-4 transition-all duration-200 ${
          hudPlacement === 'bottom' ? 'bottom-5' : 'top-4'
        }`}
      >
        <div
          ref={textHudRef}
          className="pointer-events-auto flex max-w-2xl flex-col items-center text-center [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]"
        >
          <p className="inline-flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-indigo-300">
            <span>
              Panduan {stepIdx + 1}/{TOUR_STEPS.length}
            </span>
            <span>•</span>
            <span>{currentStep.sectionLabel}</span>
            {isFirst && userName ? <span>• Hai, {userName}</span> : null}
          </p>

          <h2 className="mt-1 text-base font-bold tracking-tight text-white sm:text-lg">
            {currentStep.title}
          </h2>

          <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-zinc-100 sm:text-[13px]">
            {currentStep.description}
          </p>

          <ul className="mt-2.5 flex max-w-xl flex-col items-center gap-1.5 text-left text-[11px] leading-relaxed text-zinc-200 sm:text-xs">
            {currentStep.details.map((tip, i) => (
              <li key={i} className="inline-flex items-start gap-1.5">
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
                <span>{tip}</span>
              </li>
            ))}
          </ul>

          {/* Compact pill navigation controls */}
          <div className="mt-3.5 inline-flex flex-wrap items-center justify-center gap-3 rounded-full border border-white/15 bg-zinc-900/75 px-4 py-1.5 backdrop-blur-md">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-200 transition hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Selesai & Mulai</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-300 transition hover:text-indigo-200"
              >
                <span>Lanjut</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            <span className="h-3 w-px bg-white/20" aria-hidden="true" />

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 transition hover:text-white"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Lewati Panduan</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
