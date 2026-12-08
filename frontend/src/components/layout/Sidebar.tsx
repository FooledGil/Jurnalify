import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BookOpenCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Settings,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { Role } from '../../types/models';

export interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles: Role[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="h-5 w-5 shrink-0" aria-hidden="true" />,
    roles: ['STUDENT', 'INSTRUCTOR', 'TEACHER', 'ADMIN']
  },
  {
    to: '/jurnal',
    label: 'Jurnal Harian',
    icon: <BookOpenCheck className="h-5 w-5 shrink-0" aria-hidden="true" />,
    roles: ['STUDENT', 'INSTRUCTOR', 'TEACHER', 'ADMIN']
  },
  {
    to: '/kalender',
    label: 'Kalender PKL',
    icon: <CalendarDays className="h-5 w-5 shrink-0" aria-hidden="true" />,
    roles: ['STUDENT', 'INSTRUCTOR', 'TEACHER', 'ADMIN']
  },
  {
    to: '/catatan-kegiatan',
    label: 'Catatan Kegiatan',
    icon: <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />,
    roles: ['STUDENT', 'INSTRUCTOR', 'TEACHER', 'ADMIN']
  },
  {
    to: '/kehadiran',
    label: 'Kehadiran',
    icon: <ClipboardCheck className="h-5 w-5 shrink-0" aria-hidden="true" />,
    roles: ['STUDENT', 'INSTRUCTOR', 'TEACHER', 'ADMIN']
  },
  {
    to: '/riwayat-pekerjaan',
    label: 'Riwayat Pekerjaan',
    icon: <FolderKanban className="h-5 w-5 shrink-0" aria-hidden="true" />,
    roles: ['STUDENT', 'INSTRUCTOR', 'TEACHER', 'ADMIN']
  },
  {
    to: '/dokumen',
    label: 'Dokumen dan Ekspor',
    icon: <FileSpreadsheet className="h-5 w-5 shrink-0" aria-hidden="true" />,
    roles: ['STUDENT', 'INSTRUCTOR', 'TEACHER', 'ADMIN']
  },
  {
    to: '/bimbingan',
    label: 'Panel Pembimbing',
    icon: <Users className="h-5 w-5 shrink-0" aria-hidden="true" />,
    roles: ['INSTRUCTOR', 'TEACHER', 'ADMIN']
  },
  {
    to: '/profil',
    label: 'Profil PKL',
    icon: <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />,
    roles: ['STUDENT', 'ADMIN']
  },
  {
    to: '/pengaturan',
    label: 'Pengaturan',
    icon: <Settings className="h-5 w-5 shrink-0" aria-hidden="true" />,
    roles: ['STUDENT', 'INSTRUCTOR', 'TEACHER', 'ADMIN']
  }
];

const ROLE_LABELS: Record<Role, string> = {
  STUDENT: 'Murid PKL',
  INSTRUCTOR: 'Instruktur IDUKA',
  TEACHER: 'Guru Pembimbing',
  ADMIN: 'Administrator'
};

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile
}: SidebarProps) {
  const { user, logout } = useAuth();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const role = user?.role ?? 'STUDENT';
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));
  const initials = (user?.name || 'JP')
    .split(' ')
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  const navContent = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm">
            JP
          </div>
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">Jurnal PKL Smart</p>
              <p className="truncate text-[11px] text-slate-500">Produktivitas PKL SMK</p>
            </div>
          )}
        </div>
        {isMobileDrawer ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu navigasi"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            className="hidden rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav aria-label="Navigasi utama" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => {
              if (isMobileDrawer) onCloseMobile();
            }}
            title={collapsed && !isMobileDrawer ? item.label : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              } ${collapsed && !isMobileDrawer ? 'justify-center px-2' : ''}`
            }
          >
            {item.icon}
            {(!collapsed || isMobileDrawer) && <span className="truncate">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-3">
        <div
          className={`flex items-center gap-3 rounded-xl bg-slate-50 p-2.5 ${
            collapsed && !isMobileDrawer ? 'justify-center' : ''
          }`}
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="h-9 w-9 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
              {initials}
            </div>
          )}
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
              <p className="truncate text-xs text-slate-500">{ROLE_LABELS[role]}</p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          title="Keluar"
          className={`mt-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {(!collapsed || isMobileDrawer) && <span>Keluar</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 lg:block ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi mobile"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full w-72 max-w-[85vw]">{navContent(true)}</div>
        </div>
      )}
    </>
  );
}
