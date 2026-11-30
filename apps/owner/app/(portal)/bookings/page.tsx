'use client';

import { useCallback, useEffect, useState } from 'react';
import { useOwnerAuth } from '@/lib/auth-context';
import Link from 'next/link';
import { getSocket, getSocketToken } from '@/lib/socket';

interface BookingFromAPI {
  id: string;
  bookingRef: string;
  turfId: string;
  userName: string;
  userPhone: string;
  date: string;
  slots: number[];
  totalAmount: number;
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  turf: { name: string; location: string; pricePerHour: number };
}

type FilterStatus = 'all' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

function formatCurrency(n: number) { return `₹${n.toLocaleString('en-IN')}`; }
function formatDate(s: string) { return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
function formatHour(h: number) { const p = h < 12 ? 'AM' : 'PM'; const hr = h % 12 === 0 ? 12 : h % 12; return `${hr}:00 ${p}`; }

const statusStyle: Record<string, string> = {
  CONFIRMED: 'text-accent bg-accent-subtle border-border-accent',
  COMPLETED: 'text-text-secondary bg-elevated border-border',
  CANCELLED: 'text-danger bg-danger-subtle border-[rgba(255,82,82,0.2)]',
};
const statusLabel: Record<string, string> = {
  CONFIRMED: '✅ Confirmed',
  COMPLETED: '🏁 Completed',
  CANCELLED: '❌ Cancelled',
};


export default function BookingsPage() {
  const { owner } = useOwnerAuth();
  const ownerId = owner?.id;
  const [bookings, setBookings] = useState<BookingFromAPI[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasTurf, setHasTurf] = useState(true);
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [realtimeToast, setRealtimeToast] = useState<string | null>(null);

  const fetchBookings = useCallback(() => {
    if (!ownerId) return;
    setLoading(true);
    const params = new URLSearchParams({ ownerId });
    if (filter !== 'all') params.set('status', filter);
    fetch(`/api/bookings?${params}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error === 'No turf found') { setHasTurf(false); setLoading(false); return; }
        setBookings(d.bookings ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [filter, ownerId]); // ownerId is stable string

  useEffect(() => { fetchBookings(); }, [fetchBookings]);

  // Socket listener for live incoming bookings
  useEffect(() => {
    if (!ownerId) return;
    const socket = getSocket();
    getSocketToken().then((token) => {
      socket.emit('join_owner_room', { ownerId, token: token || undefined });
    });

    const handleNewBooking = (newBooking: any) => {
      console.log('⚡ [Owner Bookings Socket] New booking:', newBooking);
      setBookings((prev) => [
        newBooking,
        ...prev.filter((b) => b.id !== newBooking.id && b.bookingRef !== newBooking.bookingRef),
      ]);
      setRealtimeToast(`⚡ New Realtime Booking! ${newBooking.userName} (${newBooking.bookingRef})`);
      setTimeout(() => setRealtimeToast(null), 5000);
    };

    socket.on('booking_created', handleNewBooking);

    return () => {
      socket.off('booking_created', handleNewBooking);
      socket.emit('leave_owner_room', ownerId);
    };
  }, [ownerId]);

  if (!owner) return null;

  const handleStatusChange = async (id: string, newStatus: string) => {
    setActionLoading(id + newStatus);
    try {
      await fetch(`/api/bookings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      setBookings((prev) =>
        prev.map((b) => b.id === id ? { ...b, status: newStatus as BookingFromAPI['status'] } : b)
      );
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  if (!hasTurf) {
    return (
      <div className="p-4 md:p-6 max-w-3xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="text-6xl mb-4">📋</div>
        <h1 className="font-display text-2xl font-extrabold text-text-primary mb-2">No Turf Yet</h1>
        <p className="text-text-secondary text-sm mb-6">Set up your turf first to see bookings.</p>
        <Link href="/setup-turf" className="px-6 py-3 bg-accent text-white font-bold rounded-xl hover:bg-[#FF7A7F] transition-colors no-underline">
          Set Up My Turf →
        </Link>
      </div>
    );
  }

  const counts = {
    all: bookings.length,
    CONFIRMED: bookings.filter((b) => b.status === 'CONFIRMED').length,
    COMPLETED: bookings.filter((b) => b.status === 'COMPLETED').length,
    CANCELLED: bookings.filter((b) => b.status === 'CANCELLED').length,
  };

  const filtered = filter === 'all' ? bookings : bookings.filter((b) => b.status === filter);

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto relative">
      {/* Realtime Toast Banner */}
      {realtimeToast && (
        <div className="fixed top-4 right-4 z-50 bg-accent text-white font-extrabold text-sm py-3 px-5 rounded-2xl shadow-[0_8px_30px_rgba(255,90,95,0.4)] border border-white/20 animate-bounce flex items-center gap-2">
          <span>⚡</span>
          <span>{realtimeToast}</span>
        </div>
      )}

      <div className="mb-6 animate-fade-in-up">
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-text-primary">Bookings</h1>
        <div className="text-sm text-text-secondary mt-1">All bookings for your turf — real-time from database</div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 mb-5 scrollbar-none [&::-webkit-scrollbar]:hidden animate-fade-in-up delay-1">
        {(['all', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as FilterStatus[]).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`shrink-0 px-4 py-2 rounded-full text-sm font-bold border transition-all duration-200 ${
              filter === s
                ? 'bg-accent text-white border-accent shadow-[0_2px_12px_rgba(255,90,95,0.3)]'
                : 'bg-elevated border-border text-text-muted hover:border-accent hover:text-accent'
            }`}
          >
            {s === 'all' ? '📋 All' : statusLabel[s]}
            <span className="ml-1.5 text-[11px] opacity-70">({counts[s as keyof typeof counts] ?? 0})</span>
          </button>
        ))}
      </div>

      {/* List */}
      <div className="space-y-3 animate-fade-in-up delay-2">
        {loading ? (
          [1, 2, 3].map((i) => (
            <div key={i} className="bg-card border border-border rounded-xl p-4 skeleton h-20" />
          ))
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-text-muted">
            <div className="text-5xl mb-4">📭</div>
            <div className="font-semibold text-text-secondary">
              {bookings.length === 0 ? 'No bookings yet — share your turf to get started!' : 'No bookings match this filter'}
            </div>
          </div>
        ) : (
          filtered.map((booking) => {
            const isExpanded = expandedId === booking.id;
            return (
              <div key={booking.id} className="bg-card border border-border rounded-xl overflow-hidden transition-all duration-200 hover:border-[rgba(255,255,255,0.1)]">
                <div className="flex items-center gap-3 p-4 cursor-pointer" onClick={() => setExpandedId(isExpanded ? null : booking.id)}>
                  <div className="w-10 h-10 rounded-full bg-elevated border border-border flex items-center justify-center font-bold text-text-primary shrink-0">
                    {booking.userName[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-text-primary text-sm">{booking.userName}</span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusStyle[booking.status]}`}>
                        {statusLabel[booking.status]}
                      </span>
                    </div>
                    <div className="text-xs text-text-muted mt-0.5 flex flex-wrap gap-2">
                      <span>📅 {formatDate(booking.date)}</span>
                      <span>⏰ {formatHour(booking.slots[0])} – {formatHour(booking.slots[booking.slots.length - 1] + 1)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="font-display font-bold text-accent text-sm">{formatCurrency(booking.totalAmount)}</div>
                    <div className={`text-text-muted text-xs transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>▼</div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-border px-4 pb-4 animate-fade-in">
                    <div className="grid grid-cols-2 gap-3 mt-3 mb-4">
                      {[
                        { label: 'Booking Ref', value: booking.bookingRef },
                        { label: 'Phone', value: booking.userPhone },
                        { label: 'Date', value: formatDate(booking.date) },
                        { label: 'Duration', value: `${booking.slots.length} hour${booking.slots.length > 1 ? 's' : ''}` },
                        { label: 'Time', value: `${formatHour(booking.slots[0])} – ${formatHour(booking.slots[booking.slots.length - 1] + 1)}` },
                        { label: 'Total Amount', value: formatCurrency(booking.totalAmount) },
                        { label: 'Paid Online (Advance)', value: '₹100' },
                        { label: 'Collect at Venue', value: formatCurrency(Math.max(0, booking.totalAmount - 100)) },
                        { label: 'Booked At', value: new Date(booking.createdAt).toLocaleString('en-IN') },
                        { label: 'Turf', value: booking.turf?.name ?? '—' },
                      ].map(({ label, value }) => (
                        <div key={label}>
                          <div className="text-[10px] uppercase tracking-wider font-semibold text-text-muted mb-0.5">{label}</div>
                          <div className="text-sm text-text-primary font-medium">{value}</div>
                        </div>
                      ))}
                    </div>

                    {booking.status === 'CONFIRMED' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleStatusChange(booking.id, 'COMPLETED')}
                          disabled={!!actionLoading}
                          className="flex-1 py-2.5 rounded-xl bg-elevated border border-border text-text-secondary font-bold text-sm hover:border-accent hover:text-accent transition-all disabled:opacity-50"
                        >
                          {actionLoading === booking.id + 'COMPLETED' ? '...' : '🏁 Mark Completed'}
                        </button>
                        <button
                          onClick={() => handleStatusChange(booking.id, 'CANCELLED')}
                          disabled={!!actionLoading}
                          className="px-4 py-2.5 rounded-xl bg-danger-subtle border border-[rgba(255,82,82,0.2)] text-danger font-bold text-sm hover:bg-[rgba(255,82,82,0.2)] transition-all disabled:opacity-50"
                        >
                          {actionLoading === booking.id + 'CANCELLED' ? '...' : 'Cancel'}
                        </button>
                      </div>
                    )}
                    {(booking.status === 'COMPLETED' || booking.status === 'CANCELLED') && (
                      <div className="text-xs text-text-muted italic">
                        {booking.status === 'COMPLETED' ? '🏁 This booking has been completed.' : '❌ This booking was cancelled.'}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
