import { Link } from 'react-router-dom';
import { Menu, PenLine, UserCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const { user, activeStudentId, setActiveStudentId } = useAuth();

  const supervised = user?.supervisedStudents ?? [];
  const isSupervisor = user && user.role !== 'STUDENT';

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

        {isSupervisor && supervised.length > 0 && (
          <div className="hidden items-center gap-2 sm:flex">
            <label htmlFor="active-student-select" className="text-xs font-medium text-slate-500">
              Peserta Aktif:
            </label>
            <select
              id="active-student-select"
              value={activeStudentId ?? ''}
              onChange={(e) => setActiveStudentId(e.target.value || undefined)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-indigo-500"
            >
              {supervised.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} {s.className ? `(${s.className})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        {user?.role === 'STUDENT' && (
          <Link
            to="/jurnal"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:text-sm"
          >
            <PenLine className="h-4 w-4" aria-hidden="true" />
            <span>Isi Jurnal</span>
          </Link>
        )}

        <Link
          to={user?.role === 'STUDENT' || user?.role === 'ADMIN' ? '/profil' : '/pengaturan'}
          className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
        >
          <UserCircle2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <span className="max-w-[140px] truncate">{user?.name}</span>
        </Link>
      </div>
    </header>
  );
}
