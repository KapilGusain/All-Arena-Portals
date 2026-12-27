'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useOwnerAuth } from '@/lib/auth-context';
import { ArrowRightIcon } from '@/components/Icons';

interface Booking {
  id: string;
  bookingRef: string;
  userName: string;
  date: string;
  slots: number[];
  totalAmount: number;
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  turf: { name: string };
}

function formatCurrency(n: number) {
  return `₹${n.toLocaleString('en-IN')}`;
}
function formatDate(s: string) {
  return new Date(s).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
function formatHour(h: number) {
  const p = h < 12 ? 'AM' : 'PM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${p}`;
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

const PLATFORM_FEE_INR = 20;
const getOwnerNetAmount = (totalAmount: number) => Math.max(0, totalAmount - PLATFORM_FEE_INR);

function groupByMonth(bookings: Booking[]) {
  const map: Record<string, { bookings: number; earned: number }> = {};
  bookings.forEach((b) => {
    const key = new Date(b.date).toLocaleDateString('en-IN', {
      month: 'short',
      year: 'numeric',
    });
    if (!map[key]) map[key] = { bookings: 0, earned: 0 };
    map[key].bookings++;
    if (b.status !== 'CANCELLED') map[key].earned += getOwnerNetAmount(b.totalAmount);
  });
  return Object.entries(map)
    .map(([month, data]) => ({ month, ...data }))
    .slice(0, 6);
}

export default function EarningsPage() {
  const { owner, activeTurfId } = useOwnerAuth();
  const ownerId = owner?.id;
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasTurf, setHasTurf] = useState(true);

  useEffect(() => {
    if (!ownerId) return;
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams({ ownerId });
    if (activeTurfId) params.set('turfId', activeTurfId);
    fetch(`/api/bookings?${params}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        if (controller.signal.aborted) return;
        setBookings(d.bookings ?? []);
        if (d.bookings === undefined && d.error) setHasTurf(false);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [ownerId, activeTurfId]);

  if (!owner) return null;

  if (!hasTurf) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center space-y-3">
        <h1 className="font-display text-2xl font-medium text-text-primary">No turf set up yet</h1>
        <p className="text-text-secondary text-sm max-w-sm">
          Register your arena to start tracking bookings and revenue.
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

  const completed = bookings.filter((b) => b.status === 'COMPLETED');
  const confirmed = bookings.filter((b) => b.status === 'CONFIRMED');
  const cancelled = bookings.filter((b) => b.status === 'CANCELLED');
  const totalEarned = completed.reduce((s, b) => s + getOwnerNetAmount(b.totalAmount), 0);
  const pendingEarnings = confirmed.reduce((s, b) => s + getOwnerNetAmount(b.totalAmount), 0);
  const totalRevenue = totalEarned + pendingEarnings;
  const avgPerBooking = completed.length ? Math.round(totalEarned / completed.length) : 0;
  const months = groupByMonth(bookings);
  const maxEarned = Math.max(...months.map((m) => m.earned), 1);

  const overviewStats = [
    { label: 'Total earned', value: formatCurrency(totalEarned), sub: `${completed.length} completed` },
    { label: 'Upcoming', value: formatCurrency(pendingEarnings), sub: `${confirmed.length} confirmed` },
    { label: 'Total revenue', value: formatCurrency(totalRevenue), sub: 'earned and upcoming' },
    { label: 'Average booking', value: formatCurrency(avgPerBooking), sub: `${cancelled.length} cancelled` },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div className="pb-4 border-b border-border">
        <h1 className="font-display text-2xl md:text-3xl font-medium text-text-primary">
          Earnings
        </h1>
        <p className="text-xs text-text-secondary mt-1">
          Revenue breakdown from completed and confirmed slots
        </p>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {overviewStats.map((stat) => (
          <div key={stat.label} className="bg-card border border-border rounded-xl p-4">
            <div className="text-xs text-text-secondary">{stat.label}</div>
            {loading ? (
              <div className="h-7 w-20 bg-elevated rounded mt-2 animate-pulse" />
            ) : (
              <div className="font-display text-2xl font-medium text-text-primary mt-1 tabular-nums">
                {stat.value}
              </div>
            )}
            <div className="text-xs text-text-muted mt-1">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Monthly Revenue Breakdown */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <div className="text-sm font-medium text-text-primary">Monthly revenue</div>
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-5 bg-elevated rounded animate-pulse" />
            ))}
          </div>
        ) : months.length === 0 ? (
          <div className="text-center text-text-muted text-sm py-6">
            No completed bookings yet
          </div>
        ) : (
          <div className="space-y-3">
            {months.map((month, idx) => (
              <div key={month.month} className="flex items-center gap-3">
                <div className="w-20 text-xs font-mono text-text-secondary shrink-0">
                  {month.month}
                </div>
                <div className="flex-1 bg-surface border border-border rounded-md h-2.5 overflow-hidden">
                  <div
                    className={`h-full rounded-sm transition-[width] duration-500 ${
                      idx === 0 ? 'bg-accent' : 'bg-text-secondary/50'
                    }`}
                    style={{ width: `${(month.earned / maxEarned) * 100}%` }}
                  />
                </div>
                <div className="text-xs font-mono font-medium text-text-primary w-20 text-right shrink-0 tabular-nums">
                  {formatCurrency(month.earned)}
                </div>
                <div className="text-xs font-mono text-text-muted w-16 text-right shrink-0 tabular-nums">
                  {month.bookings} bkgs
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Transaction History */}
      <div className="space-y-3">
        <div className="text-sm font-medium text-text-primary">Booking history</div>
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-card border border-border rounded-xl p-4 h-16 animate-pulse" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="bg-card border border-border rounded-xl text-center text-text-muted text-sm py-8">
            No bookings yet
          </div>
        ) : (
          <div className="bg-card border border-border rounded-xl divide-y divide-border overflow-hidden">
            {bookings.slice(0, 20).map((booking) => {
              const cfg = statusConfig[booking.status] ?? statusConfig.COMPLETED;
              return (
                <div key={booking.id} className="px-4 py-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-elevated border border-border flex items-center justify-center shrink-0 font-medium text-xs text-text-primary">
                    {booking.userName[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-text-primary truncate">
                        {booking.userName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md border ${cfg.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
                        {cfg.label}
                      </span>
                    </div>
                    <div className="text-xs text-text-muted mt-0.5 font-mono tabular-nums">
                      {formatDate(booking.date)} · {formatHour(booking.slots[0])} –{' '}
                      {formatHour(booking.slots[booking.slots.length - 1] + 1)}
                      {booking.turf?.name && <span className="ml-2 font-body">· {booking.turf.name}</span>}
                    </div>
                  </div>
                  <div
                    className={`font-mono font-medium text-sm shrink-0 tabular-nums ${
                      booking.status === 'CANCELLED'
                        ? 'text-text-muted line-through'
                        : 'text-text-primary'
                    }`}
                  >
                    {formatCurrency(booking.totalAmount)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
