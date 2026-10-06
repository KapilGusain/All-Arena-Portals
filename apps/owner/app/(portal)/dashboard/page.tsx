'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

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

function formatCurrency(n: number) {
  return `₹${n.toLocaleString('en-IN')}`;
}
function formatDate(s: string) {
  return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function formatHour(h: number) {
  const p = h < 12 ? 'AM' : 'PM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${p}`;
}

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

export default function DashboardPage() {
  const [bookings, setBookings] = useState<BookingFromAPI[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/bookings')
      .then((r) => r.json())
      .then((d) => { setBookings(d.bookings ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const confirmed = bookings.filter((b) => b.status === 'CONFIRMED');
  const completed = bookings.filter((b) => b.status === 'COMPLETED');
  const totalEarned = completed.reduce((s, b) => s + b.totalAmount, 0);
  const pendingRevenue = confirmed.reduce((s, b) => s + b.totalAmount, 0);
  const recent = [...bookings].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);

  const stats = [
    { icon: '💰', label: 'Total Earned', value: formatCurrency(totalEarned), sub: 'Completed bookings', color: 'text-accent', bg: 'bg-accent-subtle border-border-accent' },
    { icon: '⏳', label: 'Upcoming Revenue', value: formatCurrency(pendingRevenue), sub: 'Confirmed bookings', color: 'text-warning', bg: 'bg-[rgba(255,215,64,0.06)] border-[rgba(255,215,64,0.2)]' },
    { icon: '📋', label: 'Total Bookings', value: String(bookings.length), sub: `${completed.length} completed`, color: 'text-purple', bg: 'bg-purple-subtle border-[rgba(124,77,255,0.2)]' },
    { icon: '✅', label: 'Confirmed', value: String(confirmed.length), sub: 'Active slots', color: 'text-accent', bg: 'bg-card border-border' },
  ];

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6 animate-fade-in-up">
        <div className="text-[13px] text-text-secondary mb-1">Welcome back 👋</div>
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-text-primary">Dashboard</h1>
        <div className="text-sm text-text-secondary mt-1">Real-time data from your Aiven MySQL database</div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {stats.map((stat, i) => (
          <div key={stat.label} className={`animate-fade-in-up bg-card border rounded-xl p-4 delay-${i + 1} ${stat.bg}`}>
            <div className="text-2xl mb-2">{stat.icon}</div>
            {loading ? (
              <div className="skeleton h-7 w-20 rounded mb-1" />
            ) : (
              <div className={`font-display text-xl font-extrabold ${stat.color}`}>{stat.value}</div>
            )}
            <div className="text-xs font-semibold text-text-secondary mt-0.5">{stat.label}</div>
            <div className="text-[11px] text-text-muted mt-0.5">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Recent Bookings */}
      <div className="animate-fade-in-up delay-2">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-base font-bold">📅 Recent Bookings</h2>
          <Link href="/bookings" className="text-xs font-semibold text-accent no-underline hover:underline">
            View all →
          </Link>
        </div>

        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-card border border-border rounded-xl p-4 skeleton h-16" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-8 text-center">
            <div className="text-4xl mb-3">📭</div>
            <div className="text-text-muted text-sm">No bookings yet. Connect your database to see live data.</div>
          </div>
        ) : (
          <div className="space-y-2">
            {recent.map((booking) => (
              <div key={booking.id} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3 hover:border-[rgba(255,255,255,0.1)] transition-colors">
                <div className="w-9 h-9 rounded-full bg-elevated border border-border flex items-center justify-center font-bold text-text-primary shrink-0">
                  {booking.userName[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-text-primary text-sm truncate">{booking.userName}</span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusStyle[booking.status]}`}>
                      {statusLabel[booking.status]}
                    </span>
                  </div>
                  <div className="text-xs text-text-muted mt-0.5">
                    {formatDate(booking.date)} · {formatHour(booking.slots[0])} – {formatHour(booking.slots[booking.slots.length - 1] + 1)}
                  </div>
                </div>
                <div className="font-display font-bold text-accent text-sm shrink-0">
                  {formatCurrency(booking.totalAmount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* DB Status Banner */}
      {/* <div className="mt-5 bg-[rgba(255,215,64,0.06)] border border-[rgba(255,215,64,0.2)] rounded-xl px-4 py-3 flex items-start gap-3 animate-fade-in-up delay-3">
        <span className="text-xl shrink-0">💡</span>
        <div className="text-[13px] text-warning">
          <span className="font-bold">Database not connected yet.</span> Add your Aiven MySQL credentials to{' '}
          <code className="text-[11px] bg-elevated rounded px-1">.env</code> in both{' '}
          <code className="text-[11px] bg-elevated rounded px-1">apps/user</code> and{' '}
          <code className="text-[11px] bg-elevated rounded px-1">apps/owner</code>, then run{' '}
          <code className="text-[11px] bg-elevated rounded px-1">npm run db:push</code> and{' '}
          <code className="text-[11px] bg-elevated rounded px-1">npm run db:seed</code> from the user app.
        </div>
      </div> */}
    </div>
  );
}
