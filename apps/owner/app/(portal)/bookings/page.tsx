'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useOwnerAuth } from '@/lib/auth-context';
import { getSocket, getSocketToken } from '@/lib/socket';
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronDownIcon,
  ClockIcon,
} from '@/components/Icons';

interface BookingFromAPI {
  id: string;
  bookingRef: string;
  turfId: string;
  userName: string;
  userPhone: string;
  date: string;
  courtNumber?: number;
  slots: number[];
  totalAmount: number;
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  turf: { name: string; location: string; pricePerHour: number; courtCount?: number };
}

type FilterStatus = 'all' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

function formatCurrency(n: number) { return `₹${n.toLocaleString('en-IN')}`; }
function formatDate(s: string) { return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
function formatHour(h: number) { const p = h < 12 ? 'AM' : 'PM'; const hr = h % 12 === 0 ? 12 : h % 12; return `${hr}:00 ${p}`; }

function getBookingTimes(b: BookingFromAPI) {
  const [year, month, day] = b.date.split('-').map(Number);
  const startHour = b.slots.length > 0 ? Math.min(...b.slots) : 0;
  const endHour = b.slots.length > 0 ? Math.max(...b.slots) + 1 : 0;
  return {
    startMs: new Date(year, month - 1, day, startHour, 0, 0).getTime(),
    endMs: new Date(year, month - 1, day, endHour, 0, 0).getTime(),
  };
}

function sortBookingsByClosestTime(list: BookingFromAPI[]): BookingFromAPI[] {
  const nowMs = Date.now();
  return [...list].sort((a, b) => {
    const aTime = getBookingTimes(a);
    const bTime = getBookingTimes(b);
    const aUpcoming = aTime.endMs > nowMs && a.status !== 'CANCELLED';
    const bUpcoming = bTime.endMs > nowMs && b.status !== 'CANCELLED';

    if (aUpcoming && !bUpcoming) return -1;
    if (!aUpcoming && bUpcoming) return 1;
    if (aUpcoming && bUpcoming) return aTime.startMs - bTime.startMs;
    return bTime.startMs - aTime.startMs;
  });
}

const statusConfig: Record<string, { dot: string; badge: string; label: string }> = {
  CONFIRMED: {
    dot: 'bg-purple',
    badge: 'text-purple bg-purple-subtle border-purple/30',
    label: 'Confirmed',
  },
  COMPLETED: {
    dot: 'bg-text-secondary',
    badge: 'text-text-secondary bg-elevated border-border',
    label: 'Completed',
  },
  CANCELLED: {
    dot: 'bg-danger',
    badge: 'text-danger bg-danger-subtle border-danger/30',
    label: 'Cancelled',
  },
};


export default function BookingsPage() {
  const { owner, activeTurfId } = useOwnerAuth();
  const ownerId = owner?.id;
  const [bookings, setBookings] = useState<BookingFromAPI[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasTurf, setHasTurf] = useState(true);
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [realtimeToast, setRealtimeToast] = useState<string | null>(null);

  const fetchBookings = useCallback((signal?: AbortSignal) => {
    if (!ownerId) return;
    setLoading(true);
    const params = new URLSearchParams({ ownerId });
    if (activeTurfId) params.set('turfId', activeTurfId);
    if (filter !== 'all') params.set('status', filter);
    fetch(`/api/bookings?${params}`, { signal })
      .then((r) => r.json())
      .then((d) => {
        if (signal?.aborted) return;
        if (d.error === 'No turf found') { setHasTurf(false); setLoading(false); return; }
        setBookings(d.bookings ?? []);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') setLoading(false);
      });
  }, [filter, ownerId, activeTurfId]);

  useEffect(() => {
    const controller = new AbortController();
    fetchBookings(controller.signal);
    return () => controller.abort();
  }, [fetchBookings]);

  // Socket listener for live incoming bookings
  useEffect(() => {
    if (!ownerId) return;
    const socket = getSocket();
    getSocketToken().then((token) => {
      socket.emit('join_owner_room', { ownerId, token: token || undefined });
    });

    const handleNewBooking = (newBooking: BookingFromAPI) => {
      console.log('⚡ [Owner Bookings Socket] New booking:', newBooking);
      if (!activeTurfId || newBooking.turfId === activeTurfId) {
        setBookings((prev) =>
          sortBookingsByClosestTime([
            newBooking,
            ...prev.filter((b) => b.id !== newBooking.id && b.bookingRef !== newBooking.bookingRef),
          ])
        );
      }
      setRealtimeToast(
        `⚡ New Realtime Booking${newBooking.turf?.name ? ` (${newBooking.turf.name})` : ''}! ${newBooking.userName} (${newBooking.bookingRef})`
      );
      setTimeout(() => setRealtimeToast(null), 5000);
    };

    socket.on('booking_created', handleNewBooking);

    return () => {
      socket.off('booking_created', handleNewBooking);
      socket.emit('leave_owner_room', ownerId);
    };
  }, [ownerId, activeTurfId]);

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
        sortBookingsByClosestTime(
          prev.map((b) => b.id === id ? { ...b, status: newStatus as BookingFromAPI['status'] } : b)
        )
      );
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  if (!hasTurf) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center space-y-3">
        <h1 className="font-display text-2xl font-medium text-text-primary">No turf set up yet</h1>
        <p className="text-text-secondary text-sm max-w-sm">
          Set up your arena first to view and manage player bookings.
        </p>
        <Link
          href="/setup-turf"
          className="inline-flex items-center gap-2 h-10 px-4 bg-accent text-[#111312] font-display font-semibold text-xs rounded-lg hover:bg-[#FF6E73] no-underline"
        >
          <span>Set up arena</span>
          <ArrowRightIcon className="w-3.5 h-3.5" />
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
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 relative">
      {realtimeToast && (
        <div className="fixed top-4 right-4 z-50 bg-elevated text-text-primary font-medium text-xs py-2.5 px-4 rounded-lg border border-border flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-purple" aria-hidden="true" />
          <span>{realtimeToast}</span>
        </div>
      )}

      <div className="pb-4 border-b border-border">
        <h1 className="font-display text-2xl md:text-3xl font-medium text-text-primary">
          Bookings
        </h1>
        <p className="text-xs text-text-secondary mt-1">
          Live player reservations and status updates
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-none] [&::-webkit-scrollbar]:hidden">
        {(['all', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as FilterStatus[]).map((s) => {
          const isActive = filter === s;
          const label = s === 'all' ? 'All' : statusConfig[s]?.label ?? s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`shrink-0 h-9 px-3.5 rounded-lg text-xs font-medium border cursor-pointer transition-[color,background-color,border-color] duration-150 ${
                isActive
                  ? 'bg-accent-subtle text-text-primary border-accent/50'
                  : 'bg-surface border-border text-text-secondary hover:text-text-primary hover:border-white/20'
              }`}
            >
              <span>{label}</span>
              <span className="ml-1.5 font-mono text-[11px] text-text-muted tabular-nums">
                {counts[s as keyof typeof counts] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* List */}
      <div className="space-y-3">
        {loading ? (
          [1, 2, 3].map((i) => (
            <div key={i} className="bg-card border border-border rounded-xl p-4 h-20 animate-pulse" />
          ))
        ) : filtered.length === 0 ? (
          <div className="bg-card border border-border rounded-xl text-center py-14 px-6 text-sm text-text-secondary">
            {bookings.length === 0
              ? 'No bookings yet. Share your booking page link to get started.'
              : 'No bookings match this filter.'}
          </div>
        ) : (
          filtered.map((booking) => {
            const isExpanded = expandedId === booking.id;
            const cfg = statusConfig[booking.status] ?? statusConfig.COMPLETED;
            return (
              <div
                key={booking.id}
                className="bg-card border border-border rounded-xl overflow-hidden transition-colors duration-150 hover:border-white/16"
              >
                <div
                  className="flex items-center gap-3 p-4 cursor-pointer"
                  onClick={() => setExpandedId(isExpanded ? null : booking.id)}
                >
                  <div className="w-9 h-9 rounded-lg bg-elevated border border-border flex items-center justify-center font-medium text-xs text-text-primary shrink-0">
                    {booking.userName[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-text-primary text-sm">
                        {booking.userName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${cfg.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
                        {cfg.label}
                      </span>
                      {(booking.turf?.courtCount ?? 1) > 1 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium font-mono bg-elevated text-text-secondary border border-border">
                          Court {booking.courtNumber ?? 1}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-text-muted mt-1 flex flex-wrap items-center gap-3 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <CalendarIcon className="w-3.5 h-3.5" />
                        {formatDate(booking.date)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ClockIcon className="w-3.5 h-3.5" />
                        {formatHour(booking.slots[0])} – {formatHour(booking.slots[booking.slots.length - 1] + 1)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="font-mono font-medium text-text-primary text-sm tabular-nums">
                      {formatCurrency(booking.totalAmount)}
                    </div>
                    <ChevronDownIcon
                      className={`w-4 h-4 text-text-muted transition-transform duration-150 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-border px-4 pb-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4">
                      {[
                        { label: 'Booking ref', value: booking.bookingRef, mono: true },
                        { label: 'Phone', value: booking.userPhone, mono: true },
                        { label: 'Date', value: formatDate(booking.date), mono: true },
                        { label: 'Duration', value: `${booking.slots.length} hour${booking.slots.length > 1 ? 's' : ''}`, mono: true },
                        { label: 'Time', value: `${formatHour(booking.slots[0])} – ${formatHour(booking.slots[booking.slots.length - 1] + 1)}`, mono: true },
                        { label: 'Total amount', value: formatCurrency(booking.totalAmount), mono: true },
                        { label: 'Paid online', value: '₹100', mono: true },
                        { label: 'Collect at venue', value: formatCurrency(Math.max(0, booking.totalAmount - 100)), mono: true },
                        { label: 'Arena', value: booking.turf?.name ?? '—', mono: false },
                        ...((booking.turf?.courtCount ?? 1) > 1
                          ? [{ label: 'Court', value: `Court ${booking.courtNumber ?? 1}`, mono: true }]
                          : []),
                      ].map(({ label, value, mono }) => (
                        <div key={label}>
                          <div className="text-[11px] text-text-muted mb-0.5">{label}</div>
                          <div className={`text-xs text-text-primary font-medium ${mono ? 'font-mono tabular-nums' : ''}`}>
                            {value}
                          </div>
                        </div>
                      ))}
                    </div>

                    {booking.status === 'CONFIRMED' && (
                      <div className="flex gap-2 pt-2 border-t border-border">
                        <button
                          type="button"
                          onClick={() => handleStatusChange(booking.id, 'COMPLETED')}
                          disabled={!!actionLoading}
                          className="flex-1 h-9 rounded-lg bg-elevated border border-border text-text-primary font-medium text-xs hover:border-white/20 disabled:opacity-50 cursor-pointer"
                        >
                          {actionLoading === booking.id + 'COMPLETED' ? 'Updating…' : 'Mark completed'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(booking.id, 'CANCELLED')}
                          disabled={!!actionLoading}
                          className="h-9 px-4 rounded-lg bg-danger-subtle border border-danger/30 text-danger font-medium text-xs hover:bg-danger/20 disabled:opacity-50 cursor-pointer"
                        >
                          {actionLoading === booking.id + 'CANCELLED' ? 'Updating…' : 'Cancel'}
                        </button>
                      </div>
                    )}
                    {(booking.status === 'COMPLETED' || booking.status === 'CANCELLED') && (
                      <div className="text-xs text-text-muted pt-2 border-t border-border">
                        {booking.status === 'COMPLETED'
                          ? 'This booking has been completed.'
                          : 'This booking was cancelled.'}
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
