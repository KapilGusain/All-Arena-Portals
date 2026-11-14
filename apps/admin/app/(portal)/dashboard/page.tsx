'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import TurfDrawer from '@/components/TurfDrawer';

interface Stats {
  totalTurfs: number;
  activeTurfs: number;
  totalOwners: number;
  pendingOwners: number;
  totalBookings: number;
  totalUsers: number;
  totalRevenue: number;
  recentBookings: number;
}

interface SystemStatusData {
  database: { status: 'online' | 'offline'; latencyMs: number; details: string; ok: boolean };
  pool: { status: 'online' | 'warning' | 'offline'; active: number; limit: number; details: string; ok: boolean };
  email: { status: 'verified' | 'unconfigured' | 'error'; user?: string; details: string; ok: boolean };
  realtime: { status: 'online' | 'idle'; port: number; details: string; ok: boolean };
  timestamp: string;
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
  const [selectedTurfId, setSelectedTurfId] = useState<string | null>(null);

  // Live system status states
  const [systemStatus, setSystemStatus] = useState<SystemStatusData | null>(null);
  const [checkingSystem, setCheckingSystem] = useState(false);

  const fetchSystemStatus = useCallback(async () => {
    setCheckingSystem(true);
    try {
      const res = await fetch('/api/admin/system-status');
      if (res.ok) {
        const data = await res.json();
        setSystemStatus(data);
      }
    } catch (err) {
      console.error('Failed to check live system status:', err);
    } finally {
      setCheckingSystem(false);
    }
  }, []);

  const fetchAll = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    fetchAll();
    fetchSystemStatus();
  }, [fetchAll, fetchSystemStatus]);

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
        <p className="text-slate-400 text-xs sm:text-sm mt-1">Live platform data — turfs, owners, bookings &amp; revenue.</p>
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
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {pendingOwners.map((o) => {
                const pendingTurf = o.turfs?.find((t: any) => t.approvalStatus === 'PENDING_REVIEW') || o.turfs?.[0];
                return (
                  <div key={o.id} className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm text-white truncate">{o.name}</p>
                        {pendingTurf?.approvalStatus === 'PENDING_REVIEW' ? (
                          <span className="px-2 py-0.5 text-[10px] rounded-full font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Arena Request
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] rounded-full font-bold bg-slate-800 text-slate-400 border border-slate-700">
                            New Owner
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 truncate mt-0.5">{o.email} · {o.phone}</p>
                      {pendingTurf && (
                        <p className="text-xs text-emerald-400 font-medium truncate mt-1 flex items-center gap-1.5">
                          <span>🏟️</span> {pendingTurf.name} {pendingTurf.city ? `· ${pendingTurf.city}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                      {pendingTurf && (
                        <button
                          onClick={() => setSelectedTurfId(pendingTurf.id)}
                          className="px-2.5 py-1.5 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-bold text-xs rounded-lg border border-amber-500/40 transition-colors cursor-pointer flex items-center gap-1"
                          title="Review full arena details"
                        >
                          <span>📋</span> Review Turf
                        </button>
                      )}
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
                );
              })}
            </div>
          )}
          <Link href="/owners" className="block text-center text-xs text-emerald-400 hover:underline font-semibold pt-1">
            View All Owners →
          </Link>
        </div>

        {/* Live System Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base sm:text-lg text-white">Live System Status</h3>
              <p className="text-[11px] text-slate-400">Actual diagnostics &amp; health telemetry</p>
            </div>
            <button
              onClick={fetchSystemStatus}
              disabled={checkingSystem}
              className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              <span className={checkingSystem ? 'animate-spin' : ''}>↻</span>
              <span>{checkingSystem ? 'Testing...' : 'Test Now'}</span>
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            {/* Database Ping */}
            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex justify-between items-center gap-2">
              <div className="min-w-0">
                <p className="text-slate-200 font-medium">Database (MySQL / Aiven)</p>
                <p className="text-[10px] text-slate-500 truncate">
                  {systemStatus?.database.details || 'Executing live query...'}
                </p>
              </div>
              <span className={`font-semibold shrink-0 ${systemStatus?.database.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                {systemStatus ? (systemStatus.database.ok ? `● ${systemStatus.database.latencyMs}ms` : '✕ Offline') : '● Checking...'}
              </span>
            </div>

            {/* Connection Pool */}
            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex justify-between items-center gap-2">
              <div className="min-w-0">
                <p className="text-slate-200 font-medium">Connection Pool</p>
                <p className="text-[10px] text-slate-500 truncate">
                  {systemStatus?.pool.details || 'Measuring active pool threads...'}
                </p>
              </div>
              <span className={`font-semibold shrink-0 ${systemStatus?.pool.ok ? 'text-emerald-400' : 'text-amber-400'}`}>
                {systemStatus ? (systemStatus.pool.ok ? `● ${systemStatus.pool.active} Active` : '⚠ Warning') : '● Checking...'}
              </span>
            </div>

            {/* Email SMTP */}
            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex justify-between items-center gap-2">
              <div className="min-w-0">
                <p className="text-slate-200 font-medium">Email Transport (Gmail SMTP)</p>
                <p className="text-[10px] text-slate-500 truncate">
                  {systemStatus?.email.details || 'Verifying SMTP handshake...'}
                </p>
              </div>
              <span className={`font-semibold shrink-0 ${
                systemStatus?.email.status === 'verified' ? 'text-emerald-400'
                : systemStatus?.email.status === 'unconfigured' ? 'text-amber-400'
                : 'text-red-400'
              }`}>
                {systemStatus ? (
                  systemStatus.email.status === 'verified' ? '● Verified'
                  : systemStatus.email.status === 'unconfigured' ? '⚠ Not Set'
                  : '✕ Error'
                ) : '● Checking...'}
              </span>
            </div>

            {/* Realtime Server */}
            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex justify-between items-center gap-2">
              <div className="min-w-0">
                <p className="text-slate-200 font-medium">Realtime Engine (Socket.IO)</p>
                <p className="text-[10px] text-slate-500 truncate">
                  {systemStatus?.realtime.details || 'Testing HTTP polling endpoint...'}
                </p>
              </div>
              <span className={`font-semibold shrink-0 ${systemStatus?.realtime.ok ? 'text-emerald-400' : 'text-slate-500'}`}>
                {systemStatus ? (systemStatus.realtime.ok ? '● Online (5000)' : '○ Standby') : '● Checking...'}
              </span>
            </div>
          </div>

          {stats && (
            <div className="pt-2 text-xs text-slate-400 border-t border-slate-800 flex items-center justify-between">
              <span><strong className="text-slate-200">{stats.totalUsers}</strong> registered users</span>
              <span className="text-[10px] text-slate-500">Updated {new Date().toLocaleTimeString()}</span>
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
          <table className="w-full text-left text-sm text-slate-300 min-w-160">
            <thead className="bg-slate-950 text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-4 sm:px-6 py-3 font-semibold">Ref</th>
                <th className="px-4 sm:px-6 py-3 font-semibold">Turf</th>
                <th className="px-4 sm:px-6 py-3 font-semibold">Customer</th>
                <th className="px-4 sm:px-6 py-3 font-semibold">Date &amp; Time</th>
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

      {/* Turf Review Drawer */}
      {selectedTurfId && (
        <TurfDrawer
          turfId={selectedTurfId}
          onClose={() => { setSelectedTurfId(null); fetchAll(); }}
          onUpdated={fetchAll}
        />
      )}
    </div>
  );
}
