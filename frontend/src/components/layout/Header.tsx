import { Link } from 'react-router-dom';
import { FileDown, HelpCircle, Menu, PenLine, UserCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface HeaderProps {
  onOpenMobileMenu: () => void;
  onOpenGuide: () => void;
}

export function Header({ onOpenMobileMenu, onOpenGuide }: HeaderProps) {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/[0.07] bg-[#0C0D0F]/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="inline-flex rounded-xl border border-white/10 bg-[#151619] p-2 text-zinc-300 hover:bg-[#1E2025] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <span className="text-sm font-semibold tracking-tight text-zinc-100 lg:hidden">
          Jurnal PKL
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenGuide}
          aria-label="Buka panduan penggunaan"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#151619] px-3.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:text-white"
        >
          <HelpCircle className="h-3.5 w-3.5 text-[#6EA1FF]" aria-hidden="true" />
          <span>Panduan</span>
        </button>

        <Link
          to="/dokumen"
          data-tour="download-docx"
          className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-[#151619] px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-[#38D399]/40 hover:bg-[#38D399]/10 hover:text-[#38D399] sm:inline-flex"
        >
          <FileDown className="h-3.5 w-3.5 text-[#38D399]" aria-hidden="true" />
          <span>Download DOCX</span>
        </Link>

        <Link
          to="/jurnal"
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 sm:text-[13px]"
        >
          <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Isi Jurnal</span>
        </Link>

        <Link
          to="/profil"
          data-tour="header-profil"
          className="hidden items-center gap-2 rounded-full border border-white/10 bg-[#151619] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-[#1B1C20] md:inline-flex"
        >
          <UserCircle2 className="h-4 w-4 text-zinc-400" aria-hidden="true" />
          <span className="max-w-[140px] truncate">{user?.name}</span>
        </Link>
      </div>
    </header>
  );
}
