'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { FaObjectGroup } from 'react-icons/fa';
import { useOwnerAuth } from '@/lib/auth-context';
import { useRouter } from 'next/navigation';
import HelpSupportButton from './HelpSupportButton';

const NAV_ITEMS_ALWAYS = [
  { href: '/dashboard', icon: '📊', label: 'Dashboard' },
  { href: '/settings', icon: '⚙️', label: 'Settings' },
];

const NAV_ITEMS_TURF = [
  { href: '/my-turf', icon: '🏟️', label: 'My Turf' },
  { href: '/slots', icon: '🗓️', label: 'Slot Management' },
  { href: '/bookings', icon: '📋', label: 'Bookings' },
  { href: '/earnings', icon: '💰', label: 'Earnings' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { owner, logout } = useOwnerAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Determine which nav items to show based on owner approval status or turf approval status
  const turfApproved = owner?.turfs?.some((t) => t.approvalStatus === 'APPROVED') || owner?.turfs?.[0]?.approvalStatus === 'APPROVED';
  const isApproved = owner?.status === 'APPROVED' || turfApproved;
  const NAV_ITEMS = isApproved
    ? [
        { href: '/dashboard', icon: '📊', label: 'Dashboard' },
        { href: '/my-turf', icon: '🏟️', label: 'My Turf' },
        { href: '/slots', icon: '🗓️', label: 'Slot Management' },
        { href: '/bookings', icon: '📋', label: 'Bookings' },
        { href: '/earnings', icon: '💰', label: 'Earnings' },
        { href: '/settings', icon: '⚙️', label: 'Settings' },
      ]
    : [
        { href: '/dashboard', icon: '📊', label: 'Dashboard' },
        { href: '/settings', icon: '⚙️', label: 'Settings' },
      ];

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const NavLinks = () => (
    <>
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-[rgba(255,255,255,0.06)]">
        <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center text-white font-display font-black text-[25px] shadow-[0_0_20px_rgba(255,90,95,0.3)]">
          <FaObjectGroup />
        </div>
        <div>
          <div className="font-display font-bold text-text-primary text-sm leading-none">AllArena</div>
          <div className="text-[10px] text-text-secondary tracking-wider uppercase mt-0.5">Owner Portal</div>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all duration-200 group no-underline ${isActive
                ? 'bg-accent-subtle text-accent border border-border-accent shadow-[0_0_12px_rgba(255,90,95,0.1)]'
                : 'text-text-secondary hover:bg-elevated hover:text-text-primary border border-transparent'
                }`}
            >
              <span className={`text-lg transition-transform duration-200 ${isActive ? '' : 'group-hover:scale-110'}`}>
                {item.icon}
              </span>
              <span>{item.label}</span>
              {isActive && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-accent shadow-[0_0_6px_rgba(255,90,95,0.8)]" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom: Profile + Support + Logout */}
      <div className="p-4 border-t border-[rgba(255,255,255,0.06)] space-y-2">
        <HelpSupportButton className="w-full justify-center rounded-xl py-2" />
        {owner ? (
          <>
            {/* Profile Card */}
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-elevated border border-border">
              <div className="w-8 h-8 rounded-full bg-accent/20 text-accent font-bold text-sm flex items-center justify-center shrink-0">
                {owner.name ? owner.name[0].toUpperCase() : 'O'}
              </div>
              <div className="flex-1 overflow-hidden">
                <div className="text-xs font-semibold text-text-primary truncate">{owner.name}</div>
                <div className="text-[10px] text-text-secondary truncate">{owner.email || owner.phone}</div>
              </div>
            </div>

            {/* Logout Button */}
            {!showLogoutConfirm ? (
              <button
                id="btn-logout"
                onClick={() => setShowLogoutConfirm(true)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-text-secondary border border-border bg-elevated hover:border-red-500/40 hover:text-red-400 hover:bg-red-500/5 transition-all duration-200 cursor-pointer"
              >
                <span>🚪</span>
                <span>Logout</span>
              </button>
            ) : (
              <div className="flex gap-1.5">
                <button
                  onClick={handleLogout}
                  className="flex-1 py-2 rounded-xl text-xs font-bold bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-all cursor-pointer"
                >
                  Yes, Logout
                </button>
                <button
                  onClick={() => setShowLogoutConfirm(false)}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold bg-elevated border border-border text-text-secondary hover:text-text-primary transition-all cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </>
        ) : (
          <Link
            href="/login"
            className="flex items-center justify-center w-full py-2 bg-accent/10 border border-accent/30 text-accent rounded-lg text-xs font-bold no-underline"
          >
            Login as Owner
          </Link>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-60 shrink-0 bg-surface border-r border-[rgba(255,255,255,0.06)] min-h-screen sticky top-0">
        <NavLinks />
      </aside>

      {/* Mobile Top Bar */}
      <div className="md:hidden sticky top-0 z-50 flex items-center justify-between px-4 py-3 bg-[rgba(22,27,34,0.95)] backdrop-blur-md border-b border-[rgba(255,255,255,0.06)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-accent flex items-center justify-center text-white font-display font-black shadow-[0_0_16px_rgba(255,90,95,0.3)]">
            <FaObjectGroup size={14} />
          </div>
          <div>
            <div className="font-display font-bold text-text-primary text-sm leading-none">AllArena</div>
            <div className="text-[9px] text-text-secondary tracking-wider uppercase mt-0.5">Owner Portal</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <HelpSupportButton compact />
          {/* Mobile Logout */}
          <button
            id="btn-logout-mobile"
            onClick={handleLogout}
            className="text-text-secondary hover:text-red-400 text-xs px-2 py-1.5 rounded-lg bg-elevated border border-border hover:border-red-500/40 transition-all font-semibold"
            title="Logout"
          >
            🚪 Logout
          </button>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-elevated border border-border text-text-primary"
            aria-label="Toggle menu"
          >
            {mobileOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="md:hidden fixed top-0 left-0 h-full w-65 bg-surface border-r border-[rgba(255,255,255,0.06)] z-50 flex flex-col animate-slide-in-left">
            <NavLinks />
          </aside>
        </>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[rgba(22,27,34,0.95)] backdrop-blur-md border-t border-[rgba(255,255,255,0.06)] flex items-center justify-around px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 z-40">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 p-2 rounded-lg transition-all duration-200 no-underline ${isActive ? 'text-accent' : 'text-text-secondary hover:text-text-secondary'}`}
            >
              <span className={`text-xl transition-transform duration-200 ${isActive ? 'scale-110' : ''}`}>
                {item.icon}
              </span>
              <span className={`text-[9px] font-semibold tracking-wide uppercase ${isActive ? 'text-accent' : 'text-text-secondary'}`}>
                {item.label.split(' ')[0]}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
