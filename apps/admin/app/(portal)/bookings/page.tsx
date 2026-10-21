'use client';

import { useState, useEffect, useCallback } from 'react';

interface Booking {
  id: string;
  bookingRef: string;
  userName: string;
  userPhone: string;
  date: string;
  slots: number[];
  totalAmount: number;
  status: string;
  createdAt: string;
  turf: { id: string; name: string; location: string; city: string } | null;
  user: { name: string; email: string | null } | null;
}

function formatHour(h: number): string {
  const p = h >= 12 ? 'PM' : 'AM';
  const d = h % 12 === 0 ? 12 : h % 12;
  return `${d}:00 ${p}`;
}

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);
    try {
      const res = await fetch(`/api/admin/bookings?${params}`);
      const data = await res.json();
      setBookings(data.bookings || []);
      setTotalPages(data.pages || 1);
      setTotal(data.total || 0);
    } catch (err) {
      console.error('Error fetching bookings:', err);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => { fetchBookings(); }, [fetchBookings]);

  // Reset page on filter/search change
  useEffect(() => { setPage(1); }, [search, statusFilter]);

  async function updateStatus(bookingId: string, status: string) {
    setUpdatingId(bookingId);
    await fetch('/api/admin/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId, status }),
    });
    fetchBookings();
    setUpdatingId(null);
  }

  const totalRevenue = bookings
    .filter((b) => b.status !== 'CANCELLED')
    .reduce((s, b) => s + b.totalAmount, 0);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">System Bookings</h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            {total.toLocaleString()} total booking{total !== 1 ? 's' : ''} · ₹{totalRevenue.toLocaleString('en-IN')} on this page
          </p>
        </div>
        <div className="flex gap-1.5 sm:gap-2 flex-wrap">
          {['', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((s) => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                statusFilter === s ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-emerald-500/40'
              }`}>
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search ref, name, phone, turf..."
        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-emerald-500 placeholder:text-slate-500"
      />

      {/* Mobile Card List (Below md) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 animate-pulse h-32" />
          ))
        ) : bookings.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-500 text-sm">
            No bookings found
          </div>
        ) : bookings.map((b) => {
          const s = [...(b.slots || [])].sort((a, r) => a - r);
          const timeStr = s.length > 0 ? `${formatHour(s[0])} – ${formatHour(s[s.length - 1] + 1)}` : '—';
          return (
            <div key={b.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-emerald-400">{b.bookingRef}</span>
                <span className={`px-2 py-0.5 text-[10px] rounded-full font-semibold border ${
                  b.status === 'CONFIRMED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : b.status === 'COMPLETED' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                  : 'bg-red-500/10 text-red-400 border-red-500/20'
                }`}>{b.status}</span>
              </div>

              <div>
                <p className="font-semibold text-white text-sm">{b.turf?.name ?? '—'}</p>
                <p className="text-xs text-slate-400">{b.turf?.city} · {b.date} ({timeStr})</p>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800/80">
                <div>
                  <p className="text-white font-medium">{b.userName}</p>
                  <p className="text-slate-400">{b.userPhone}</p>
                </div>
                <div className="text-right">
                  <p className="text-base font-bold text-white">₹{b.totalAmount.toLocaleString('en-IN')}</p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-1 border-t border-slate-800/60">
                {b.status === 'CONFIRMED' && (
                  <button
                    onClick={() => updateStatus(b.id, 'COMPLETED')}
                    disabled={updatingId === b.id}
                    className="flex-1 py-1.5 bg-blue-500/15 text-blue-400 border border-blue-500/25 hover:bg-blue-500/25 text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Mark Completed
                  </button>
                )}
                {b.status !== 'CANCELLED' && (
                  <button
                    onClick={() => updateStatus(b.id, 'CANCELLED')}
                    disabled={updatingId === b.id}
                    className="flex-1 py-1.5 bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table (md and up) */}
      <div className="hidden md:block bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300 min-w-[750px]">
            <thead className="bg-slate-950 text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-5 py-3 font-semibold">Ref</th>
                <th className="px-5 py-3 font-semibold">Turf</th>
                <th className="px-5 py-3 font-semibold">Customer</th>
                <th className="px-5 py-3 font-semibold">Date & Time</th>
                <th className="px-5 py-3 font-semibold">Amount</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-5 py-4"><div className="h-4 bg-slate-800 rounded w-full" /></td>
                    ))}
                  </tr>
                ))
              ) : bookings.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-500">No bookings found</td></tr>
              ) : bookings.map((b) => {
                const s = [...(b.slots || [])].sort((a, r) => a - r);
                const timeStr = s.length > 0
                  ? `${formatHour(s[0])} – ${formatHour(s[s.length - 1] + 1)}`
                  : '—';
                return (
                  <tr key={b.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs font-bold text-emerald-400">{b.bookingRef}</span>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-semibold text-white">{b.turf?.name ?? '—'}</p>
                      <p className="text-slate-500">{b.turf?.city}</p>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <p className="text-white font-medium">{b.userName}</p>
                      <p className="text-slate-400">{b.userPhone}</p>
                      {b.user?.email && <p className="text-slate-500 truncate max-w-[140px]">{b.user.email}</p>}
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-semibold text-white">{b.date}</p>
                      <p className="text-slate-400">{timeStr}</p>
                    </td>
                    <td className="px-5 py-3 font-bold text-white">₹{b.totalAmount.toLocaleString('en-IN')}</td>
                    <td className="px-5 py-3">
                      <span className={`px-2.5 py-1 text-xs rounded-full font-semibold border ${
                        b.status === 'CONFIRMED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : b.status === 'COMPLETED' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                      }`}>{b.status}</span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex gap-1.5">
                        {b.status === 'CONFIRMED' && (
                          <button
                            onClick={() => updateStatus(b.id, 'COMPLETED')}
                            disabled={updatingId === b.id}
                            className="px-2.5 py-1 bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 text-[10px] font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Complete
                          </button>
                        )}
                        {b.status !== 'CANCELLED' && (
                          <button
                            onClick={() => updateStatus(b.id, 'CANCELLED')}
                            disabled={updatingId === b.id}
                            className="px-2.5 py-1 bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 text-[10px] font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between p-3.5 bg-slate-900 border border-slate-800 rounded-2xl text-xs text-slate-400">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg hover:border-emerald-500/40 disabled:opacity-40 cursor-pointer"
            >← Prev</button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg hover:border-emerald-500/40 disabled:opacity-40 cursor-pointer"
            >Next →</button>
          </div>
        </div>
      )}
    </div>
  );
}
