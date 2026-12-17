'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ComponentType, type SVGProps } from 'react';
import { useOwnerAuth } from '@/lib/auth-context';
import HelpSupportButton from './HelpSupportButton';
import Image from 'next/image';
import {
  CalendarIcon,
  CloseIcon,
  DashboardIcon,
  DollarIcon,
  ListIcon,
  LogOutIcon,
  MenuIcon,
  SettingsIcon,
  TurfIcon,
} from './Icons';

interface NavItem {
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;
  label: string;
  shortLabel: string;
}

const NAV_ITEMS_BASIC: NavItem[] = [
  { href: '/dashboard', icon: DashboardIcon, label: 'Dashboard', shortLabel: 'Home' },
  { href: '/settings', icon: SettingsIcon, label: 'Settings', shortLabel: 'Settings' },
];

const NAV_ITEMS_APPROVED: NavItem[] = [
  { href: '/dashboard', icon: DashboardIcon, label: 'Dashboard', shortLabel: 'Home' },
  { href: '/my-turf', icon: TurfIcon, label: 'My Arena', shortLabel: 'Arenas' },
  { href: '/slots', icon: CalendarIcon, label: 'Slot management', shortLabel: 'Slots' },
  { href: '/bookings', icon: ListIcon, label: 'Bookings', shortLabel: 'Bookings' },
  { href: '/earnings', icon: DollarIcon, label: 'Earnings', shortLabel: 'Earnings' },
  { href: '/settings', icon: SettingsIcon, label: 'Settings', shortLabel: 'Settings' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { owner, activeTurfId, setActiveTurfId, logout } = useOwnerAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const turfs = owner?.turfs ?? [];
  const turfApproved = turfs.some((t) => t.approvalStatus === 'APPROVED');
  const isApproved = owner?.status === 'APPROVED' || turfApproved;
  const navItems = isApproved ? NAV_ITEMS_APPROVED : NAV_ITEMS_BASIC;

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const renderNavContent = () => (
    <>
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 py-4 border-b border-border">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <Image
          src="/allArena-logo.png"
          alt="AllArena"
          width={32}
          height={32}
          className="w-8 h-8 object-contain shrink-0"
          priority
        />
        <div>
          <div className="font-display font-semibold text-text-primary text-sm leading-none">
            AllArena
          </div>
          <div className="text-[11px] text-text-muted mt-1 leading-none">
            Owner portal
          </div>
        </div>
      </div>

      {/* Arena Switcher */}
      {owner && isApproved && (
        <div className="px-3 pt-3 pb-1 border-b border-border/60 space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              Active arena
            </span>
            <Link
              href="/setup-turf?mode=new"
              onClick={() => setMobileOpen(false)}
              className="text-[11px] font-medium text-accent hover:underline no-underline"
            >
              + Add arena
            </Link>
          </div>
          {turfs.length > 1 ? (
            <select
              aria-label="Select active arena"
              value={activeTurfId ?? 'ALL'}
              onChange={(e) => {
                const val = e.target.value;
                setActiveTurfId(val === 'ALL' ? null : val);
                setMobileOpen(false);
              }}
              className="w-full h-9 px-2.5 rounded-lg bg-card border border-border text-xs font-medium text-text-primary focus:outline-none focus:border-accent cursor-pointer"
            >
              <option value="ALL">All arenas ({turfs.length})</option>
              {turfs.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.approvalStatus === 'PENDING_REVIEW'
                    ? ' (Pending)'
                    : t.approvalStatus === 'REJECTED'
                      ? ' (Rejected)'
                      : ''}
                </option>
              ))}
            </select>
          ) : turfs.length === 1 ? (
            <div className="px-2.5 py-2 rounded-lg bg-card border border-border text-xs font-medium text-text-primary truncate">
              {turfs[0].name}
            </div>
          ) : null}
        </div>
      )}

      {/* Nav items */}
      <nav className="flex-1 p-3 space-y-1" aria-label="Owner navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 h-9 px-3 rounded-lg text-[13px] font-medium transition-[color,background-color,border-color] duration-150 no-underline ${isActive
                ? 'bg-elevated text-text-primary border border-border'
                : 'text-text-secondary hover:bg-elevated/50 hover:text-text-primary border border-transparent'
                }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-accent' : 'text-text-muted'
                  }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom: Support + Profile + Logout */}
      <div className="p-3 border-t border-border space-y-2">
        <HelpSupportButton className="w-full justify-center rounded-lg h-9" />
        {owner ? (
          <>
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-card border border-border">
              <div className="w-7 h-7 rounded-md bg-elevated border border-border text-text-primary font-medium text-xs flex items-center justify-center shrink-0">
                {owner.name ? owner.name[0].toUpperCase() : 'O'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-text-primary truncate">
                  {owner.name}
                </div>
                <div className="text-[11px] text-text-muted truncate font-mono">
                  {owner.email || owner.phone}
                </div>
              </div>
            </div>

            {!showLogoutConfirm ? (
              <button
                id="btn-logout"
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                className="w-full h-9 flex items-center justify-center gap-2 px-3 rounded-lg text-xs font-medium text-text-secondary border border-border bg-transparent hover:text-text-primary hover:bg-elevated cursor-pointer"
              >
                <LogOutIcon className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            ) : (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 h-9 rounded-lg text-xs font-medium bg-danger-subtle border border-danger/30 text-danger hover:bg-danger/20 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(false)}
                  className="flex-1 h-9 rounded-lg text-xs font-medium bg-elevated border border-border text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </>
        ) : (
          <Link
            href="/login"
            className="flex items-center justify-center w-full h-9 bg-elevated border border-border text-text-primary rounded-lg text-xs font-medium no-underline hover:border-white/20"
          >
            Sign in as owner
          </Link>
        )}

        {/* Legal & Policies */}
        <div className="pt-2 border-t border-border/60 space-y-1">
          <div className="px-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Legal &amp; Policies
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[11px]">
            <Link
              href="/partner-policies"
              onClick={() => setMobileOpen(false)}
              className="text-text-secondary hover:text-text-primary no-underline"
            >
              Partner Terms
            </Link>
            <Link
              href="/partner-policies#payouts"
              onClick={() => setMobileOpen(false)}
              className="text-text-secondary hover:text-text-primary no-underline"
            >
              Payouts &amp; 80/20
            </Link>
          </div>
          <div className="mt-2 pt-2 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-text-muted">
          <span>© {new Date().getFullYear()} AllArena. All rights reserved.</span>
          {/* <span>Payments secured by Razorpay</span> */}
        </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-60 shrink-0 bg-surface border-r border-border min-h-screen sticky top-0">
        {renderNavContent()}
      </aside>

      {/* Mobile Top Bar */}
      <div className="md:hidden sticky top-0 z-50 h-14 flex items-center justify-between px-4 bg-base/95 backdrop-blur-md border-b border-border">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Image
            src="/allArena-logo.png"
            alt="AllArena"
            width={32}
            height={32}
            className="w-8 h-8 object-contain shrink-0"
            priority
          />
          <div>
            <div className="font-display font-semibold text-text-primary text-sm leading-none">
              AllArena
            </div>
            <div className="text-[10px] text-text-muted mt-0.5 leading-none">
              Owner portal
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <HelpSupportButton compact />
          <button
            id="btn-logout-mobile"
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-text-secondary hover:text-text-primary text-xs h-8 px-2.5 rounded-lg bg-elevated border border-border font-medium cursor-pointer"
            title="Sign out"
          >
            <LogOutIcon className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-elevated border border-border text-text-primary cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <CloseIcon className="w-4 h-4" /> : <MenuIcon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="md:hidden fixed top-0 left-0 h-full w-64 bg-surface border-r border-border z-50 flex flex-col">
            {renderNavContent()}
          </aside>
        </>
      )}

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 bg-surface/95 backdrop-blur-md border-t border-border flex items-center justify-around px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 z-40"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-lg transition-colors duration-150 no-underline ${isActive ? 'text-text-primary' : 'text-text-muted hover:text-text-secondary'
                }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-accent' : ''}`} />
              <span className="text-[11px] font-medium">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
