'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { useAdminAuth } from '@/lib/auth-context';
import { FaObjectGroup } from 'react-icons/fa';

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: '📊' },
  { label: 'Turfs',     href: '/turfs',     icon: '⚽' },
  { label: 'Owners',    href: '/owners',    icon: '👤' },
  { label: 'Bookings',  href: '/bookings',  icon: '📅' },
  { label: 'Settings',  href: '/settings',  icon: '⚙️' },
];

function NavContent({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const { admin, logout } = useAdminAuth();

  const displayName = admin?.name || 'Administrator';
  const displayEmail = admin?.email || 'admin@turf.com';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'AD';

  return (
    <div className="flex flex-col h-full bg-slate-900">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-linear-to-tr from-emerald-500 to-teal-400 flex items-center justify-center font-bold text-slate-950 text-xl shadow-lg shadow-emerald-500/20 shrink-0">
            <FaObjectGroup />
          </div>
          <div>
            <h1 className="font-bold text-base leading-tight text-white">AllArena Admin</h1>
            <p className="text-[10px] text-emerald-400 font-medium tracking-wide">Control Center</p>
          </div>
        </div>

        {/* Mobile close button */}
        {onClose && (
          <button
            onClick={onClose}
            className="lg:hidden w-8 h-8 rounded-lg bg-slate-800/80 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close menu"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Navigation items */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <p className="px-3 pt-2 pb-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
          Main Menu
        </p>
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 no-underline ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 shadow-sm shadow-emerald-500/5'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <span className="text-lg w-6 text-center shrink-0">{item.icon}</span>
              <span className="truncate">{item.label}</span>
              {isActive && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)] shrink-0" />
              )}
            </Link>
          );
        })}

      {/* Admin profile footer with Sign Out */}
      <div className="p-4 border-t border-slate-800/80 mt-auto space-y-2">
        <Link
          href="/settings"
          onClick={onClose}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-800/50 hover:bg-slate-800/90 border border-slate-700/50 transition-colors group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center justify-center shrink-0 border border-emerald-500/30">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-white truncate group-hover:text-emerald-400 transition-colors">
              {displayName}
            </p>
            <p className="text-[10px] text-slate-400 truncate">{displayEmail}</p>
          </div>
          <span className="text-slate-500 group-hover:text-white text-xs">⚙️</span>
        </Link>

        <button
          onClick={() => {
            if (window.confirm('Are you sure you want to sign out from the Admin Control Center?')) {
              logout();
            }
          }}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 font-semibold text-xs transition-colors cursor-pointer"
        >
          <span>🚪</span>
          <span>Sign Out</span>
        </button>
      </div>
      </nav>
    </div>
  );
}

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const pathname = usePathname();

  // Close mobile drawer on route change
  useEffect(() => {
    onClose();
  }, [pathname]); 

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-slate-900 border-r border-slate-800 min-h-screen sticky top-0 z-20">
        <NavContent />
      </aside>

      {/* Mobile Drawer (Slide in from left) */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Drawer container */}
          <aside className="relative w-4/5 max-w-xs h-full bg-slate-900 border-r border-slate-800 flex flex-col shadow-2xl z-10 animate-slide-in-left">
            <NavContent onClose={onClose} />
          </aside>
        </div>
      )}
    </>
  );
}
