'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/ui/Navbar';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';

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

function formatHour(h: number) {
  const period = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:00 ${period}`;
}

function StatusBadge({ status }: { status: string }) {
  const styles =
    status === 'CONFIRMED'
      ? 'bg-accent/10 text-accent border-accent/30'
      : status === 'COMPLETED'
      ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
      : 'bg-red-500/10 text-red-400 border-red-500/30';
  return (
    <span className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${styles}`}>
      {status}
    </span>
  );
}

export default function BookingsPage() {
  const { user } = useAuth();
  const [phone, setPhone] = useState(user?.phone || '');
  const [bookings, setBookings] = useState<BookingFromDB[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');

  const fetchBookingsForPhone = useCallback(async (targetPhone: string) => {
    const cleaned = targetPhone.replace(/\D/g, '');
    if (cleaned.length < 10) {
      setError('Please enter a valid 10-digit phone number');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings?phone=${cleaned}`);
      const data = await res.json();
      setBookings(data.bookings ?? []);
      setSearched(true);
    } catch {
      setError('Failed to fetch bookings. Try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.phone) {
      setPhone(user.phone);
      fetchBookingsForPhone(user.phone);
    }
  }, [user, fetchBookingsForPhone]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    await fetchBookingsForPhone(phone);
  }

  return (
    <>
      <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.9)] backdrop-blur-md border-b border-border py-4 px-4">
        <h1 className="font-display text-xl font-extrabold">📋 My Bookings</h1>
      </header>

      <main className="pb-[100px] px-4 pt-6 max-w-2xl mx-auto">
        {/* Phone search form */}
        <form onSubmit={handleSearch} className="mb-6">
          <p className="text-sm text-text-muted mb-3">
            Enter your phone number to view all your bookings.
          </p>
          <div className="flex gap-2">
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit mobile number"
              className="flex-1 bg-elevated border border-border rounded-xl py-3 px-4 text-sm text-text-primary outline-none transition-colors focus:border-accent placeholder:text-text-muted"
              id="booking-phone-input"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-accent text-black font-display font-bold text-sm py-3 px-5 rounded-xl border-none cursor-pointer transition-all hover:bg-[#1aff88] disabled:opacity-50"
            >
              {loading ? '...' : 'Search'}
            </button>
          </div>
          {error && <p className="text-red-400 text-xs mt-2">{error}</p>}
        </form>

        {/* Results */}
        {searched && !loading && (
          <>
            {bookings.length === 0 ? (
              <div className="flex flex-col items-center text-center gap-3 py-12">
                <div className="text-[56px]">📋</div>
                <div className="font-display text-xl font-bold">No bookings found</div>
                <p className="text-sm text-text-muted max-w-[260px]">
                  No bookings found for this phone number. Try exploring available turfs!
                </p>
                <Link
                  href="/"
                  className="no-underline flex items-center justify-center gap-2 bg-accent text-black font-display font-bold text-[14px] py-3 px-6 rounded-full mt-2 transition-all hover:bg-[#1aff88]"
                >
                  🏟️ Explore Turfs
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-text-muted font-medium">
                  {bookings.length} booking{bookings.length > 1 ? 's' : ''} found
                </p>
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="bg-elevated border border-border rounded-2xl overflow-hidden"
                  >
                    {/* Turf image strip */}
                    {b.turf?.images?.[0] && (
                      <div className="relative h-28 overflow-hidden">
                        <img
                          src={b.turf.images[0]}
                          alt={b.turf.name}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                        <div className="absolute bottom-3 left-4">
                          <p className="font-display font-bold text-white text-base leading-tight">
                            {b.turf.name}
                          </p>
                          <p className="text-xs text-white/70">{b.turf.location}</p>
                        </div>
                        <div className="absolute top-3 right-3">
                          <StatusBadge status={b.status} />
                        </div>
                      </div>
                    )}
                    <div className="p-4">
                      {!b.turf?.images?.[0] && (
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <p className="font-bold text-text-primary">{b.turf?.name ?? 'Turf'}</p>
                            <p className="text-xs text-text-muted">{b.turf?.location}</p>
                          </div>
                          <StatusBadge status={b.status} />
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2 text-xs mt-2">
                        <div>
                          <p className="text-text-muted">Ref</p>
                          <p className="font-mono font-bold text-accent">{b.bookingRef}</p>
                        </div>
                        <div>
                          <p className="text-text-muted">Date</p>
                          <p className="font-semibold text-text-primary">{b.date}</p>
                        </div>
                        <div>
                          <p className="text-text-muted">Time Slots</p>
                          <p className="font-semibold text-text-primary">
                            {b.slots.map(formatHour).join(', ')}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-muted">Amount</p>
                          <p className="font-bold text-accent">₹{b.totalAmount.toLocaleString()}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* Initial state (not searched yet) */}
        {!searched && (
          <div className="flex flex-col items-center text-center gap-3 py-10 text-text-muted">
            <span className="text-[56px]">🔍</span>
            <p className="text-sm">Enter your phone number above to see your booking history.</p>
          </div>
        )}
      </main>

      <Navbar />
    </>
  );
}
