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
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-200/70 bg-[#FAFAFA]/85 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="inline-flex rounded-xl border border-zinc-200 bg-white p-2 text-zinc-700 hover:bg-zinc-50 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <span className="text-sm font-semibold tracking-tight text-zinc-900 lg:hidden">
          Jurnal PKL
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenGuide}
          aria-label="Buka panduan penggunaan"
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:text-zinc-950"
        >
          <HelpCircle className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
          <span>Panduan</span>
        </button>

        <Link
          to="/dokumen"
          data-tour="download-docx"
          className="hidden items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-800 sm:inline-flex"
        >
          <FileDown className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <span>Download DOCX</span>
        </Link>

        <Link
          to="/jurnal"
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 sm:text-[13px]"
        >
          <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Isi Jurnal</span>
        </Link>

        <Link
          to="/profil"
          data-tour="header-profil"
          className="hidden items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 md:inline-flex"
        >
          <UserCircle2 className="h-4 w-4 text-zinc-400" aria-hidden="true" />
          <span className="max-w-[140px] truncate">{user?.name}</span>
        </Link>
      </div>
    </header>
  );
}
