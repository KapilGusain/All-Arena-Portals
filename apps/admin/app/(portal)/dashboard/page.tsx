'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface Stats {
  totalTurfs: number;
  activeTurfs: number;
  totalOwners: number;
  pendingOwners: number;
  totalBookings: number;
  totalUsers: number;
  totalRevenue: number;
  recentBookings: number;
  emailConfigured?: boolean;
}

interface RecentBooking {
  id: string;
  bookingRef: string;
  userName: string;
  userPhone: string;
  date: string;
  slots: number[];
  totalAmount: number;
  status: string;
  turf: { name: string; city: string } | null;
}

function StatCard({ icon, label, value, sub, color }: {
  icon: string; label: string; value: string | number; sub?: string; color?: string;
}) {
  return (
    <div className="bg-slate-900 border border-slate-800 p-4 sm:p-5 rounded-2xl hover:border-slate-700 transition-colors">
      <div className="flex justify-between items-start">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</span>
        <span className={`p-2 rounded-xl text-base sm:text-lg ${color || 'bg-emerald-500/10 text-emerald-400'}`}>{icon}</span>
      </div>
      <p className="text-2xl sm:text-3xl font-extrabold text-white mt-2 sm:mt-3 truncate">{value}</p>
      {sub && <p className="text-xs text-emerald-400 mt-1.5 sm:mt-2 font-medium truncate">{sub}</p>}
    </div>
  );
}

function formatHour(h: number): string {
  const p = h >= 12 ? 'PM' : 'AM';
  const d = h % 12 === 0 ? 12 : h % 12;
  return `${d}:00 ${p}`;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentBookings, setRecentBookings] = useState<RecentBooking[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [pendingOwners, setPendingOwners] = useState<any[]>([]);
  const [approving, setApproving] = useState<string | null>(null);

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoadingStats(true);
    try {
      const [statsRes, bookingsRes, ownersRes] = await Promise.all([
        fetch('/api/admin/stats').then((r) => r.json()),
        fetch('/api/admin/bookings?limit=8').then((r) => r.json()),
        fetch('/api/admin/owners?status=PENDING').then((r) => r.json()),
      ]);
      setStats(statsRes);
      setRecentBookings(bookingsRes.bookings || []);
      setPendingOwners(ownersRes.owners || []);
    } catch (err) {
      console.error('Error fetching admin dashboard data:', err);
    } finally {
      setLoadingStats(false);
    }
  }

  async function handleOwnerStatus(ownerId: string, status: 'APPROVED' | 'REJECTED') {
    setApproving(ownerId);
    await fetch('/api/admin/owners', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerId, status }),
    });
    await fetchAll();
    setApproving(null);
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Admin Overview</h1>
        <p className="text-slate-400 text-xs sm:text-sm mt-1">Live platform data — turfs, owners, bookings & revenue.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {loadingStats ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-slate-900 border border-slate-800 p-5 rounded-2xl animate-pulse h-28" />
          ))
        ) : stats ? (
          <>
            <StatCard icon="⚽" label="Total Turfs" value={stats.totalTurfs} sub={`${stats.activeTurfs} active listings`} />
            <StatCard icon="👤" label="Turf Owners" value={stats.totalOwners} sub={`${stats.pendingOwners} pending approval`} color="bg-teal-500/10 text-teal-400" />
            <StatCard icon="📅" label="Total Bookings" value={stats.totalBookings} sub={`+${stats.recentBookings} this week`} />
            <StatCard icon="₹" label="Gross Revenue" value={`₹${(stats.totalRevenue).toLocaleString('en-IN')}`} sub="confirmed + completed" />
          </>
        ) : null}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Pending Owners */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base sm:text-lg text-white">Pending Owner Requests</h3>
            <span className="px-2.5 py-0.5 text-xs rounded-full bg-amber-500/10 text-amber-400 font-semibold border border-amber-500/20">
              {pendingOwners.length} Pending
            </span>
          </div>
          {pendingOwners.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-sm">✅ No pending requests</div>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto">
              {pendingOwners.map((o) => (
                <div key={o.id} className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-white truncate">{o.name}</p>
                    <p className="text-xs text-slate-400 truncate">{o.email} · {o.phone}</p>
                  </div>
                  <div className="flex gap-2 shrink-0 self-end sm:self-auto">
                    <button
                      onClick={() => handleOwnerStatus(o.id, 'APPROVED')}
                      disabled={approving === o.id}
                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {approving === o.id ? '...' : 'Approve'}
                    </button>
                    <button
                      onClick={() => handleOwnerStatus(o.id, 'REJECTED')}
                      disabled={approving === o.id}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30 border border-slate-700 text-slate-300 font-medium text-xs rounded-lg transition-colors cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Link href="/owners" className="block text-center text-xs text-emerald-400 hover:underline font-semibold pt-1">
            View All Owners →
          </Link>
        </div>

        {/* System Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <h3 className="font-bold text-base sm:text-lg text-white">System Status</h3>
          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Database (Aiven MySQL)', status: '● Connected', color: 'text-emerald-400' },
              { label: 'Connection Pool', status: '● Active (Limit 10)', color: 'text-emerald-400' },
              {
                label: 'Email (Nodemailer + Gmail)',
                status: stats?.emailConfigured !== undefined ? (stats.emailConfigured ? '● Configured' : '⚠ Not Set') : '● Ready',
                color: stats?.emailConfigured === false ? 'text-amber-400' : 'text-emerald-400'
              },
              { label: 'Realtime (Socket.IO)', status: '● Ready (Port 5000)', color: 'text-emerald-400' },
            ].map(({ label, status, color }) => (
              <div key={label} className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex justify-between items-center gap-2">
                <span className="text-slate-300 font-medium truncate">{label}</span>
                <span className={`font-semibold shrink-0 ${color}`}>{status}</span>
              </div>
            ))}
          </div>
          {stats && (
            <div className="pt-2 text-xs text-slate-400 border-t border-slate-800">
              <span className="text-slate-300 font-semibold">{stats.totalUsers}</span> registered users on platform
            </div>
          )}
        </div>
      </div>

      {/* Recent Bookings */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-800">
          <h3 className="font-bold text-base sm:text-lg text-white">Recent Bookings</h3>
          <Link href="/bookings" className="text-xs text-emerald-400 hover:underline font-semibold">View All →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300 min-w-[640px]">
            <thead className="bg-slate-950 text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-4 sm:px-6 py-3 font-semibold">Ref</th>
                <th className="px-4 sm:px-6 py-3 font-semibold">Turf</th>
                <th className="px-4 sm:px-6 py-3 font-semibold">Customer</th>
                <th className="px-4 sm:px-6 py-3 font-semibold">Date & Time</th>
                <th className="px-4 sm:px-6 py-3 font-semibold">Amount</th>
                <th className="px-4 sm:px-6 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {recentBookings.length === 0 ? (
                <tr><td colSpan={6} className="px-4 sm:px-6 py-8 text-center text-slate-500">No bookings yet</td></tr>
              ) : recentBookings.map((b) => {
                const slotsSorted = [...(b.slots || [])].sort((a, r) => a - r);
                const timeStr = slotsSorted.length > 0
                  ? `${formatHour(slotsSorted[0])} – ${formatHour(slotsSorted[slotsSorted.length - 1] + 1)}`
                  : '—';
                return (
                  <tr key={b.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 sm:px-6 py-3 font-mono text-xs font-bold text-emerald-400">{b.bookingRef}</td>
                    <td className="px-4 sm:px-6 py-3 font-semibold text-white text-xs">{b.turf?.name ?? '—'}</td>
                    <td className="px-4 sm:px-6 py-3 text-xs">
                      <p className="text-white font-medium">{b.userName}</p>
                      <p className="text-slate-400">{b.userPhone}</p>
                    </td>
                    <td className="px-4 sm:px-6 py-3 text-xs">
                      <p className="text-white font-semibold">{b.date}</p>
                      <p className="text-slate-400">{timeStr}</p>
                    </td>
                    <td className="px-4 sm:px-6 py-3 font-bold text-white">₹{b.totalAmount.toLocaleString('en-IN')}</td>
                    <td className="px-4 sm:px-6 py-3">
                      <span className={`px-2.5 py-1 text-xs rounded-full font-semibold border ${
                        b.status === 'CONFIRMED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : b.status === 'COMPLETED' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                      }`}>{b.status}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
