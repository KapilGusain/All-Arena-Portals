'use client';

import { useEffect, useState } from 'react';
import { useOwnerAuth } from '@/lib/auth-context';
import Link from 'next/link';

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

function groupByMonth(bookings: Booking[]) {
  const map: Record<string, { bookings: number; earned: number }> = {};
  bookings.forEach((b) => {
    const key = new Date(b.date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
    if (!map[key]) map[key] = { bookings: 0, earned: 0 };
    map[key].bookings++;
    if (b.status !== 'CANCELLED') map[key].earned += b.totalAmount;
  });
  return Object.entries(map)
    .map(([month, data]) => ({ month, ...data }))
    .slice(0, 6);
}

export default function EarningsPage() {
  const { owner } = useOwnerAuth();
  const ownerId = owner?.id;
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasTurf, setHasTurf] = useState(true);

  useEffect(() => {
    if (!ownerId) return;
    setLoading(true);
    fetch(`/api/bookings?ownerId=${ownerId}`)
      .then((r) => r.json())
      .then((d) => {
        setBookings(d.bookings ?? []);
        if (d.bookings === undefined && d.error) setHasTurf(false);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [ownerId]); // stable string dep

  if (!owner) return null;

  if (!hasTurf) {
    return (
      <div className="p-4 md:p-6 max-w-3xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="text-6xl mb-4">💰</div>
        <h1 className="font-display text-2xl font-extrabold text-text-primary mb-2">No Turf Yet</h1>
        <p className="text-text-secondary text-sm mb-6">Set up your turf to start earning.</p>
        <Link href="/setup-turf" className="px-6 py-3 bg-accent text-white font-bold rounded-xl hover:bg-[#FF7A7F] transition-colors no-underline">
          Set Up My Turf →
        </Link>
      </div>
    );
  }

  const completed = bookings.filter((b) => b.status === 'COMPLETED');
  const confirmed = bookings.filter((b) => b.status === 'CONFIRMED');
  const cancelled = bookings.filter((b) => b.status === 'CANCELLED');
  const totalEarned = completed.reduce((s, b) => s + b.totalAmount, 0);
  const pendingEarnings = confirmed.reduce((s, b) => s + b.totalAmount, 0);
  const totalRevenue = totalEarned + pendingEarnings;
  const avgPerBooking = completed.length ? Math.round(totalEarned / completed.length) : 0;
  const months = groupByMonth(bookings);
  const maxEarned = Math.max(...months.map((m) => m.earned), 1);

  const overviewStats = [
    { icon: '💰', label: 'Total Earned', value: formatCurrency(totalEarned), sub: `${completed.length} completed`, color: 'text-accent', bg: 'bg-accent-subtle border-border-accent' },
    { icon: '⏳', label: 'Upcoming', value: formatCurrency(pendingEarnings), sub: `${confirmed.length} confirmed`, color: 'text-warning', bg: 'bg-[rgba(255,215,64,0.06)] border-[rgba(255,215,64,0.2)]' },
    { icon: '📈', label: 'Total Revenue', value: formatCurrency(totalRevenue), sub: 'earned + upcoming', color: 'text-purple', bg: 'bg-purple-subtle border-[rgba(255,184,107,0.2)]' },
    { icon: '📊', label: 'Avg / Booking', value: formatCurrency(avgPerBooking), sub: `${cancelled.length} cancelled`, color: 'text-text-primary', bg: 'bg-card border-border' },
  ];

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      <div className="mb-6 animate-fade-in-up">
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-text-primary">Earnings</h1>
        <div className="text-sm text-text-secondary mt-1">Live revenue data from your database</div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {overviewStats.map((stat, i) => (
          <div key={stat.label} className={`animate-fade-in-up bg-card border rounded-xl p-4 delay-${i + 1} ${stat.bg}`}>
            <div className="text-2xl mb-2">{stat.icon}</div>
            {loading ? (
              <div className="skeleton h-7 w-20 rounded mb-1" />
            ) : (
              <div className={`font-display text-lg font-extrabold ${stat.color}`}>{stat.value}</div>
            )}
            <div className="text-xs text-text-muted mt-0.5 font-semibold">{stat.label}</div>
            <div className="text-[11px] text-text-muted mt-0.5">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Monthly Revenue Chart */}
      <div className="bg-card border border-border rounded-xl p-5 mb-5 animate-fade-in-up delay-2">
        <div className="text-sm font-bold text-text-primary mb-4">📊 Monthly Revenue</div>
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="skeleton h-5 rounded" />)}
          </div>
        ) : months.length === 0 ? (
          <div className="text-center text-text-muted text-sm py-6">
            <div className="text-3xl mb-2">📭</div>
            No completed bookings yet
          </div>
        ) : (
          <div className="space-y-3">
            {months.map((month) => (
              <div key={month.month} className="flex items-center gap-3">
                <div className="w-[80px] text-[12px] text-text-muted shrink-0">{month.month}</div>
                <div className="flex-1 bg-elevated rounded-full h-3 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-accent to-[#FFB86B] rounded-full transition-all duration-700"
                    style={{ width: `${(month.earned / maxEarned) * 100}%` }}
                  />
                </div>
                <div className="text-sm font-display font-bold text-accent w-[72px] text-right shrink-0">
                  {formatCurrency(month.earned)}
                </div>
                <div className="text-xs text-text-muted w-[50px] text-right shrink-0">{month.bookings} bkgs</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Transaction History */}
      <div className="animate-fade-in-up delay-4">
        <div className="text-sm font-bold text-text-primary mb-3">🧾 Booking History</div>
        <div className="space-y-2">
          {loading ? (
            [1, 2, 3, 4].map((i) => <div key={i} className="bg-card border border-border rounded-xl p-4 skeleton h-16" />)
          ) : bookings.length === 0 ? (
            <div className="text-center text-text-muted text-sm py-8">
              <div className="text-3xl mb-2">📭</div>
              No bookings yet — share your turf so players can book!
            </div>
          ) : (
            bookings.slice(0, 20).map((booking) => (
              <div key={booking.id} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold text-sm ${
                  booking.status === 'COMPLETED' ? 'bg-accent-subtle text-accent'
                  : booking.status === 'CONFIRMED' ? 'bg-[rgba(255,184,107,0.1)] text-purple'
                  : 'bg-danger-subtle text-danger'
                }`}>
                  {booking.userName[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-text-primary truncate">{booking.userName}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusStyle[booking.status]}`}>
                      {statusLabel[booking.status]}
                    </span>
                  </div>
                  <div className="text-xs text-text-muted mt-0.5">
                    {formatDate(booking.date)} · {formatHour(booking.slots[0])} – {formatHour(booking.slots[booking.slots.length - 1] + 1)}
                    {booking.turf?.name && <span className="ml-2 text-text-muted">· {booking.turf.name}</span>}
                  </div>
                </div>
                <div className={`font-display font-bold text-sm shrink-0 ${
                  booking.status === 'COMPLETED' ? 'text-accent'
                  : booking.status === 'CANCELLED' ? 'text-text-muted line-through'
                  : 'text-text-primary'
                }`}>
                  {formatCurrency(booking.totalAmount)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
