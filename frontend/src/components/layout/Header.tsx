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
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="inline-flex rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <span className="text-sm font-semibold text-slate-800 lg:hidden">Jurnal PKL Smart</span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenGuide}
          aria-label="Buka panduan penggunaan"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700"
        >
          <HelpCircle className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Panduan</span>
        </button>

        <Link
          to="/dokumen"
          data-tour="download-docx"
          className="hidden items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 sm:inline-flex"
        >
          <FileDown className="h-4 w-4" aria-hidden="true" />
          <span>Download DOCX</span>
        </Link>

        <Link
          to="/jurnal"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:text-sm"
        >
          <PenLine className="h-4 w-4" aria-hidden="true" />
          <span>Isi Jurnal</span>
        </Link>

        <Link
          to="/profil"
          className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 md:inline-flex"
        >
          <UserCircle2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <span className="max-w-[140px] truncate">{user?.name}</span>
        </Link>
      </div>
    </header>
  );
}
