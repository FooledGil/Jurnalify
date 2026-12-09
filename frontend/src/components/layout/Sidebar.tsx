import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BookOpenCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileDown,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Settings,
  UserCheck,
  X
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export interface NavItem {
  to: string;
  label: string;
  tourId?: string;
  icon: React.ReactNode;
}

export const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    tourId: 'nav-dashboard',
    icon: <LayoutDashboard className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
  },
  {
    to: '/jurnal',
    label: 'Jurnal Harian',
    tourId: 'nav-jurnal',
    icon: <BookOpenCheck className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
  },
  {
    to: '/kehadiran',
    label: 'Kehadiran',
    tourId: 'nav-kehadiran',
    icon: <ClipboardCheck className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
  },
  {
    to: '/catatan-kegiatan',
    label: 'Catatan Form-5',
    tourId: 'nav-catatan',
    icon: <FileText className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
  },
  {
    to: '/dokumen',
    label: 'Download DOCX',
    tourId: 'nav-dokumen',
    icon: <FileDown className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
  },
  {
    to: '/profil',
    label: 'Profil PKL',
    tourId: 'nav-profil',
    icon: <UserCheck className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
  },
  {
    to: '/kalender',
    label: 'Kalender PKL',
    icon: <CalendarDays className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
  },
  {
    to: '/riwayat-pekerjaan',
    label: 'Proyek & Template',
    icon: <FolderKanban className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
  },
  {
    to: '/pengaturan',
    label: 'Pengaturan',
    icon: <Settings className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
  }
];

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

  const initials = (user?.name || 'JP')
    .split(' ')
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  const navContent = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col border-r border-white/[0.07] bg-[#101114]">
      <div className="flex h-16 items-center justify-between border-b border-white/[0.06] px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#1B1C20] text-xs font-bold tracking-tight text-white">
            JP
          </div>
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-zinc-100">
                Jurnal PKL
              </p>
              <p className="truncate text-[11px] text-zinc-500">Workspace DOCX</p>
            </div>
          )}
        </div>
        {isMobileDrawer ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu navigasi"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            className="hidden rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200 lg:inline-flex"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav aria-label="Navigasi utama" className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            data-tour={item.tourId}
            onClick={() => {
              if (isMobileDrawer) onCloseMobile();
            }}
            title={collapsed && !isMobileDrawer ? item.label : undefined}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-all duration-150 ${
                isActive
                  ? 'bg-white font-semibold text-zinc-950 shadow-[0_2px_10px_rgba(255,255,255,0.08)]'
                  : 'font-medium text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100'
              } ${collapsed && !isMobileDrawer ? 'justify-center px-2' : ''}`
            }
          >
            {item.icon}
            {(!collapsed || isMobileDrawer) && <span className="truncate">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/[0.06] p-3">
        <div
          className={`flex items-center gap-2.5 rounded-2xl border border-white/[0.06] bg-[#151619] p-2.5 ${
            collapsed && !isMobileDrawer ? 'justify-center' : ''
          }`}
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-white/15"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#23252A] text-xs font-semibold text-zinc-100 ring-1 ring-white/10">
              {initials}
            </div>
          )}
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-zinc-100">{user?.name}</p>
              <p className="truncate text-[11px] text-zinc-500">Peserta PKL</p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          title="Keluar"
          className={`mt-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-400 transition hover:bg-rose-500/10 hover:text-rose-400 ${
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
          collapsed ? 'w-[72px]' : 'w-60'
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
            className="fixed inset-0 bg-zinc-950/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full w-64 max-w-[85vw]">{navContent(true)}</div>
        </div>
      )}
    </>
  );
}
