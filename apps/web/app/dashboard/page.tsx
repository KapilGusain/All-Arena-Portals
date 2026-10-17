'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/ui/Navbar';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { formatHourRange, DEFAULT_TURF_IMAGE } from '@/lib/utils';

// Types

interface BookingFromDB {
  id: string;
  bookingRef: string;
  turfId: string;
  turf: { name: string; location: string; images: string[]; city: string } | null;
  userName: string;
  userPhone: string;
  date: string;
  slots: number[];
  totalAmount: number;
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

// Sub-components

function StatusBadge({ status }: { status: string }) {
  const styles =
    status === 'CONFIRMED'
      ? 'bg-accent/10 text-accent border-accent/30'
      : status === 'COMPLETED'
      ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
      : 'bg-red-500/10 text-red-400 border-red-500/30';
  return (
    <span className={`inline-block px-2.5 py-1 text-[10px] font-bold rounded-full border ${styles}`}>
      {status === 'CONFIRMED' ? '✅ CONFIRMED' : status === 'COMPLETED' ? '🏁 COMPLETED' : '❌ CANCELLED'}
    </span>
  );
}

function BookingCard({ b }: { b: BookingFromDB }) {
  const rawImage = b.turf?.images?.[0]?.trim() || DEFAULT_TURF_IMAGE;
  const [imgSrc, setImgSrc] = useState(rawImage);

  return (
    <div className="bg-elevated border border-border rounded-2xl overflow-hidden shadow-lg animate-fade-in">
      <div className="relative h-28 overflow-hidden bg-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imgSrc} alt={b.turf?.name ?? 'Turf'} onError={() => setImgSrc(DEFAULT_TURF_IMAGE)}
          className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />
        <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between">
          <div>
            <p className="font-display font-extrabold text-white text-sm leading-tight">{b.turf?.name ?? 'Sports Turf'}</p>
            <p className="text-[11px] text-text-secondary mt-0.5">📍 {b.turf?.location ?? 'Location'}</p>
          </div>
          <StatusBadge status={b.status} />
        </div>
      </div>

      <div className="p-3.5 space-y-2.5">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-card border border-border/60 rounded-xl p-2.5">
            <p className="text-text-secondary text-[10px] mb-0.5">Booking Ref</p>
            <p className="font-mono font-bold text-accent text-sm">{b.bookingRef}</p>
          </div>
          <div className="bg-card border border-border/60 rounded-xl p-2.5">
            <p className="text-text-secondary text-[10px] mb-0.5">Date</p>
            <p className="font-semibold text-text-primary text-sm">📅 {b.date}</p>
          </div>
        </div>

        <div className="bg-card border border-border/60 rounded-xl p-2.5">
          <p className="text-text-secondary text-[10px] mb-1.5 font-semibold">⏰ Time Slot(s)</p>
          <div className="flex flex-wrap gap-1.5">
            {b.slots.map((slot) => (
              <span key={slot}
                className="bg-accent/10 border border-accent/30 text-accent font-semibold px-2 py-0.5 rounded-md text-[11px] font-mono">
                {formatHourRange(slot)}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-border/40 text-xs">
          <span className="text-text-secondary">Amount Paid</span>
          <span className="font-display font-extrabold text-base">₹{b.totalAmount.toLocaleString('en-IN')}</span>
        </div>
      </div>
    </div>
  );
}

// Stat Card

function StatCard({ icon, label, value, sub }: { icon: string; label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-elevated border border-border rounded-2xl p-4 flex items-start gap-3">
      <div className="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center text-xl shrink-0">
        {icon}
      </div>
      <div>
        <p className="text-[11px] text-text-secondary uppercase tracking-wider font-semibold">{label}</p>
        <p className="font-display font-extrabold text-white text-xl leading-tight">{value}</p>
        {sub && <p className="text-[11px] text-text-muted mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// Unauthenticated guard

function UnauthenticatedView() {
  return (
    <>
      <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.9)] backdrop-blur-md border-b border-border py-4 px-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-extrabold">👤 Dashboard</h1>
      </header>
      <main className="pb-25 px-4 pt-12 max-w-md mx-auto text-center flex flex-col items-center justify-center animate-fade-in">
        <div className="w-16 h-16 rounded-full bg-accent/10 border border-accent/30 text-accent text-3xl flex items-center justify-center mb-4 shadow-[0_0_20px_var(--color-accent-glow)]">
          🔒
        </div>
        <h2 className="font-display text-2xl font-bold text-white mb-2">Sign In to Access Dashboard</h2>
        <p className="text-xs text-text-secondary mb-6 leading-relaxed">
          Your dashboard has your profile details, booking history, and stats — all in one place.
        </p>
        <div className="flex flex-col gap-3 w-full">
          <Link href="/login?redirect=/dashboard"
            className="w-full py-3.5 bg-accent hover:bg-[#1aff88] text-black font-display font-bold text-sm rounded-xl transition-all shadow-[0_4px_20px_var(--color-accent-glow)] flex items-center justify-center">
            Sign In →
          </Link>
          <Link href="/register?redirect=/dashboard"
            className="w-full py-3 bg-elevated border border-border text-white font-semibold text-sm rounded-xl hover:border-accent flex items-center justify-center">
            Create Account
          </Link>
        </div>
      </main>
      <Navbar />
    </>
  );
}

// Main Dashboard

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [bookings, setBookings] = useState<BookingFromDB[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'bookings'>('overview');

  const fetchBookings = useCallback(async (phone: string) => {
    setLoadingBookings(true);
    setError('');
    try {
      const res = await fetch(`/api/bookings?phone=${phone}`);
      const data = await res.json();
      setBookings(data.bookings ?? []);
    } catch {
      setError('Failed to load bookings. Please try again.');
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => {
    if (user?.phone) fetchBookings(user.phone);
  }, [user, fetchBookings]);

  if (!user) return <UnauthenticatedView />;

  // Computed stats
  const confirmed = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const completed = bookings.filter((b) => b.status === 'COMPLETED').length;
  const totalSpent = bookings
    .filter((b) => b.status !== 'CANCELLED')
    .reduce((sum, b) => sum + b.totalAmount, 0);
  const totalHours = bookings
    .filter((b) => b.status !== 'CANCELLED')
    .reduce((sum, b) => sum + b.slots.length, 0);

  const initials = user.name ? user.name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2) : 'U';

  return (
    <>
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.92)] backdrop-blur-md border-b border-border py-3.5 px-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-extrabold">👤 Dashboard</h1>
        <button onClick={logout}
          className="px-3 py-1.5 rounded-full text-xs font-semibold border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-all cursor-pointer">
          Logout 🚪
        </button>
      </header>

      <main className="pb-25 px-4 pt-5 max-w-2xl mx-auto">

        {/* ─ Profile Card ─ */}
        <div className="bg-card border border-border rounded-2xl p-5 mb-5 relative overflow-hidden">
          <div className="absolute -top-6 -right-6 w-24 h-24 bg-accent/10 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="w-14 h-14 rounded-2xl bg-accent/20 border-2 border-accent/40 text-accent font-display font-black text-xl flex items-center justify-center shadow-[0_0_16px_var(--color-accent-glow)] shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-white text-lg leading-tight truncate">{user.name}</h2>
              <div className="flex flex-col gap-0.5 mt-1">
                {user.email && (
                  <span className="text-[11px] text-text-secondary truncate">✉️ {user.email}</span>
                )}
                <span className="text-[11px] text-text-secondary font-mono">📞 +91 {user.phone}</span>
              </div>
            </div>
            <span className="ml-auto text-accent text-[10px] font-bold bg-accent/10 px-2.5 py-1 rounded-full border border-accent/30 shrink-0">
              ✓ Active
            </span>
          </div>
        </div>

        {/* ── Tabs ── */}
        <div className="flex rounded-xl overflow-hidden border border-border mb-5">
          {(['overview', 'bookings'] as const).map((tab) => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2.5 text-xs font-bold capitalize transition-colors ${
                activeTab === tab ? 'bg-accent text-black' : 'bg-elevated text-text-muted hover:text-white'
              }`}>
              {tab === 'overview' ? '📊 Overview' : `📋 Bookings${bookings.length > 0 ? ` (${bookings.length})` : ''}`}
            </button>
          ))}
        </div>

        {/* ── Overview Tab── */}
        {activeTab === 'overview' && (
          <div className="space-y-4 animate-fade-in">
            {/* Stats grid */}
            <div className="grid grid-cols-2 gap-3">
              <StatCard icon="📋" label="Total Bookings" value={bookings.length} />
              <StatCard icon="✅" label="Active" value={confirmed} sub="confirmed slots" />
              <StatCard icon="⏱️" label="Hours Played" value={`${totalHours}h`} sub="on the turf" />
              <StatCard icon="💰" label="Total Spent" value={`₹${totalSpent.toLocaleString('en-IN')}`} />
            </div>

            {/* Account details */}
            <div className="bg-card border border-border rounded-2xl p-4">
              <h3 className="font-display font-bold text-sm text-white mb-3">Account Details</h3>
              <div className="space-y-2.5">
                {[
                  { label: 'Full Name', value: user.name, icon: '👤' },
                  { label: 'Email', value: user.email || 'Not set', icon: '✉️' },
                  { label: 'Phone', value: `+91 ${user.phone}`, icon: '📞' },
                  { label: 'Member Since', value: 'Active Player', icon: '🏆' },
                ].map(({ label, value, icon }) => (
                  <div key={label} className="flex items-center gap-3 py-2 border-b border-border/40 last:border-0">
                    <span className="text-base w-6 text-center shrink-0">{icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] text-text-muted uppercase tracking-wider font-semibold">{label}</p>
                      <p className="text-sm text-white font-medium truncate">{value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent activity */}
            {bookings.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display font-bold text-sm text-white">Recent Booking</h3>
                  <button onClick={() => setActiveTab('bookings')} className="text-accent text-xs font-bold hover:underline">
                    View All →
                  </button>
                </div>
                <BookingCard b={bookings[0]} />
              </div>
            )}

            {bookings.length === 0 && !loadingBookings && (
              <div className="bg-card border border-border rounded-2xl p-6 text-center">
                <div className="text-4xl mb-2">🏟️</div>
                <p className="font-display font-bold text-white mb-1">No bookings yet</p>
                <p className="text-xs text-text-secondary mb-4">Explore available turfs and book your first slot!</p>
                <Link href="/"
                  className="inline-flex items-center gap-2 bg-accent text-black font-display font-bold text-sm py-2.5 px-5 rounded-full transition-all hover:bg-[#1aff88] shadow-[0_4px_16px_var(--color-accent-glow)]">
                  ⚽ Explore Turfs
                </Link>
              </div>
            )}
          </div>
        )}

        {/* ── Bookings Tab ── */}
        {activeTab === 'bookings' && (
          <div className="animate-fade-in">
            {error && (
              <div className="mb-4 p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-xs">⚠️ {error}</div>
            )}

            {loadingBookings ? (
              <div className="py-16 text-center text-text-secondary animate-pulse text-sm">Fetching your bookings...</div>
            ) : bookings.length === 0 ? (
              <div className="flex flex-col items-center text-center gap-3 py-12">
                <div className="text-[56px]">📋</div>
                <div className="font-display text-xl font-bold">No Bookings Yet</div>
                <p className="text-xs text-text-secondary max-w-70">
                  You haven&apos;t booked any sports grounds yet. Explore turfs and book your slot!
                </p>
                <Link href="/"
                  className="no-underline flex items-center gap-2 bg-accent text-black font-display font-bold text-sm py-3 px-6 rounded-full mt-2 transition-all hover:bg-[#1aff88] shadow-[0_4px_16px_var(--color-accent-glow)]">
                  🏟️ Explore Turfs
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-text-secondary font-medium">
                  <span>{bookings.length} booking{bookings.length > 1 ? 's' : ''} • {completed} completed</span>
                  <button onClick={() => fetchBookings(user.phone)} className="text-accent hover:underline">
                    🔄 Refresh
                  </button>
                </div>
                {bookings.map((b) => (
                  <BookingCard key={b.id} b={b} />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <Navbar />
    </>
  );
}
