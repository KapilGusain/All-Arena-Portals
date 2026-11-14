'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAdminAuth } from '@/lib/auth-context';
import { FaObjectGroup } from 'react-icons/fa';

interface NavbarProps {
  onOpenMenu?: () => void;
}

export default function Navbar({ onOpenMenu }: NavbarProps) {
  const router = useRouter();
  const { admin } = useAdminAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Fetch pending owners count for live notifications
  useEffect(() => {
    fetch('/api/admin/owners?status=PENDING')
      .then((r) => r.json())
      .then((d) => {
        if (d && Array.isArray(d.owners)) {
          setPendingCount(d.owners.length);
        }
      })
      .catch(() => {});
  }, []);

  // Close notifications popover when clicked outside
  
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // const handleSearchSubmit = (e: React.FormEvent) => {
  //   e.preventDefault();
  //   if (searchQuery.trim()) {
  //     router.push(`/turfs?search=${encodeURIComponent(searchQuery.trim())}`);
  //     setSearchQuery('');
  //   }
  // };

  const displayName = admin?.name || 'Administrator';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'AD';

  return (
    <header className="h-14 sm:h-16 border-b border-slate-800 bg-slate-900/80 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between sticky top-0 z-30">
      {/* Left: Mobile hamburger + Page branding */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <button
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="lg:hidden w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <div className="flex items-center gap-2">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-linear-to-tr from-emerald-500 to-teal-400 flex items-center justify-center font-bold text-slate-950 text-sm shadow-sm lg:hidden shrink-0">
            <FaObjectGroup size={14} />
          </div>
          <h2 className="text-sm font-semibold text-white truncate">
            AllArena Admin
          </h2>
          <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            Live
          </span>
        </div>
      </div>

      {/* Right: Search & Actions */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Working Global Search */}
        {/* <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search turfs, owners... (Enter)"
            className="w-48 lg:w-64 bg-slate-800/60 border border-slate-700/60 rounded-xl px-3.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </form>

        {/* Live Notification Bell with Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifications((p) => !p)}
            aria-label="Notifications"
            className="w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 flex items-center justify-center text-slate-300 hover:text-white transition-colors relative cursor-pointer shrink-0"
          >
            <span className="text-sm">🔔</span>
            {pendingCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 text-[10px] font-bold bg-amber-500 text-slate-950 rounded-full ring-2 ring-slate-900 animate-pulse">
                {pendingCount}
              </span>
            )}
          </button>

          {/* Notifications Popover */}
          {showNotifications && (
            <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-4 z-50 animate-fade-in">
              <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-800">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Notifications</h4>
                <span className="text-[10px] text-emerald-400 font-semibold">Live Feed</span>
              </div>

              {pendingCount > 0 ? (
                <div className="space-y-2">
                  <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs">
                    <p className="font-semibold text-amber-400">Owner Requests Pending</p>
                    <p className="text-slate-300 mt-0.5">
                      {pendingCount} new turf owner account{pendingCount !== 1 ? 's are' : ' is'} waiting for approval.
                    </p>
                    <Link
                      href="/owners"
                      onClick={() => setShowNotifications(false)}
                      className="inline-block mt-2 text-xs font-bold text-amber-400 hover:underline"
                    >
                      Review Owners →
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-slate-500">
                  ✅ All systems clear. No pending alerts.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Admin Avatar & Profile link */}
        <Link
          href="/settings"
          className="flex items-center gap-2 pl-2 border-l border-slate-800 hover:opacity-80 transition-opacity"
          title={`Signed in as ${displayName}`}
        >
          <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center justify-center border border-emerald-500/30">
            {initials}
          </div>
        </Link>
      </div>
    </header>
  );
}
