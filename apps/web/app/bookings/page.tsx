'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/ui/Navbar';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { formatHourRange, DEFAULT_TURF_IMAGE } from '@/lib/utils';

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

function BookingItemCard({ booking: b }: { booking: BookingFromDB }) {
  const rawImage = b.turf?.images?.[0] && b.turf.images[0].trim() !== '' ? b.turf.images[0] : DEFAULT_TURF_IMAGE;
  const [imgSrc, setImgSrc] = useState(rawImage);

  return (
    <div className="bg-elevated border border-border rounded-2xl overflow-hidden shadow-lg animate-fade-in">
      {/* Turf image header */}
      <div className="relative h-32 overflow-hidden bg-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt={b.turf?.name ?? 'Turf'}
          onError={() => setImgSrc(DEFAULT_TURF_IMAGE)}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
          <div>
            <p className="font-display font-extrabold text-white text-base leading-tight">
              {b.turf?.name ?? 'Sports Turf'}
            </p>
            <p className="text-xs text-text-secondary mt-0.5">📍 {b.turf?.location ?? 'Location'}</p>
          </div>
          <StatusBadge status={b.status} />
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="bg-card border border-border/60 rounded-xl p-2.5">
            <p className="text-text-secondary text-[11px] mb-0.5">Booking Ref</p>
            <p className="font-mono font-bold text-accent text-sm">{b.bookingRef}</p>
          </div>
          <div className="bg-card border border-border/60 rounded-xl p-2.5">
            <p className="text-text-secondary text-[11px] mb-0.5">Booking Date</p>
            <p className="font-semibold text-text-primary text-sm">📅 {b.date}</p>
          </div>
        </div>

        <div className="bg-card border border-border/60 rounded-xl p-3">
          <p className="text-text-secondary text-[11px] mb-1.5 font-semibold">⏰ Time Slot(s)</p>
          <div className="flex flex-wrap gap-1.5">
            {b.slots.map((slot) => (
              <span
                key={slot}
                className="bg-accent/10 border border-accent/30 text-accent font-semibold px-2.5 py-1 rounded-md text-xs font-mono"
              >
                {formatHourRange(slot)}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-border/40 text-xs">
          <span className="text-text-secondary">Total Paid Amount</span>
          <span className="font-display font-extrabold text-accent text-base">
            ₹{b.totalAmount.toLocaleString('en-IN')}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function BookingsPage() {
  const { user, logout } = useAuth();
  const [bookings, setBookings] = useState<BookingFromDB[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchBookings = useCallback(async (phone: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/bookings?phone=${phone}`);
      const data = await res.json();
      setBookings(data.bookings ?? []);
    } catch {
      setError('Failed to load your bookings. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.phone) {
      fetchBookings(user.phone);
    }
  }, [user, fetchBookings]);

  // ── Protection Check ──
  if (!user) {
    return (
      <>
        <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.9)] backdrop-blur-md border-b border-border py-4 px-4 flex items-center justify-between">
          <h1 className="font-display text-xl font-extrabold">📋 My Bookings</h1>
        </header>

        <main className="pb-[100px] px-4 pt-12 max-w-md mx-auto text-center flex flex-col items-center justify-center animate-fade-in">
          <div className="w-16 h-16 rounded-full bg-accent/10 border border-accent/30 text-accent text-3xl flex items-center justify-center mb-4 shadow-[0_0_20px_var(--color-accent-glow)]">
            🔒
          </div>
          <h2 className="font-display text-2xl font-bold text-white mb-2">My Bookings Protected</h2>
          <p className="text-xs text-text-secondary mb-6 leading-relaxed">
            Please sign in or register to access your booked slots and booking history.
          </p>
          <div className="flex flex-col gap-3 w-full">
            <Link
              href="/login?redirect=/bookings"
              className="w-full py-3.5 bg-accent hover:bg-[#1aff88] text-black font-display font-bold text-sm rounded-xl transition-all shadow-[0_4px_20px_var(--color-accent-glow)] flex items-center justify-center"
            >
              Sign In to View Bookings →
            </Link>
            <Link
              href="/register?redirect=/bookings"
              className="w-full py-3 bg-elevated border border-border text-white font-semibold text-sm rounded-xl hover:border-accent flex items-center justify-center"
            >
              Create Account
            </Link>
          </div>
        </main>

        <Navbar />
      </>
    );
  }

  return (
    <>
      <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.9)] backdrop-blur-md border-b border-border py-4 px-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-extrabold">📋 My Bookings</h1>
        <button
          onClick={logout}
          className="px-3 py-1.5 rounded-full text-xs font-semibold border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-all cursor-pointer"
        >
          Logout 🚪
        </button>
      </header>

      <main className="pb-[100px] px-4 pt-6 max-w-2xl mx-auto">
        {/* User Card */}
        <div className="bg-card border border-border rounded-xl p-4 mb-6 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-accent/20 text-accent font-bold flex items-center justify-center text-sm border border-accent/30">
              {user.name ? user.name[0].toUpperCase() : 'U'}
            </div>
            <div>
              <div className="font-bold text-white text-sm">{user.name}</div>
              <div className="text-text-secondary text-[11px] font-mono mt-0.5">
                📞 {user.phone} {user.email ? `· ${user.email}` : ''}
              </div>
            </div>
          </div>
          <span className="text-accent text-[11px] font-bold bg-accent/10 px-2.5 py-1 rounded-full border border-accent/30">
            ✓ Logged In
          </span>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-xs">
            ⚠️ {error}
          </div>
        )}

        {/* Results */}
        {loading ? (
          <div className="py-16 text-center text-text-secondary animate-pulse text-sm">
            Fetching your bookings...
          </div>
        ) : bookings.length === 0 ? (
          <div className="flex flex-col items-center text-center gap-3 py-12">
            <div className="text-[56px]">📋</div>
            <div className="font-display text-xl font-bold">No Bookings Yet</div>
            <p className="text-xs text-text-secondary max-w-[280px]">
              You haven&apos;t booked any sports grounds yet. Explore available turfs and book your slot!
            </p>
            <Link
              href="/"
              className="no-underline flex items-center justify-center gap-2 bg-accent text-black font-display font-bold text-sm py-3 px-6 rounded-full mt-2 transition-all hover:bg-[#1aff88] shadow-[0_4px_16px_var(--color-accent-glow)]"
            >
              🏟️ Explore Turfs
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-text-secondary font-medium">
              <span>{bookings.length} booking{bookings.length > 1 ? 's' : ''} found</span>
              <button onClick={() => fetchBookings(user.phone)} className="text-accent hover:underline">
                🔄 Refresh
              </button>
            </div>
            {bookings.map((b) => (
              <BookingItemCard key={b.id} booking={b} />
            ))}
          </div>
        )}
      </main>

      <Navbar />
    </>
  );
}
