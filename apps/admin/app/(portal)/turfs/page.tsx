'use client';

import { useState, useEffect, useCallback } from 'react';
import TurfDrawer from '@/components/TurfDrawer';

interface TurfBooking {
  id: string;
  bookingRef: string;
  userName: string;
  userPhone: string;
  date: string;
  slots: number[];
  totalAmount: number;
  status: string;
  createdAt: string;
  user: { name: string; email: string | null; phone: string } | null;
}

interface TurfDetail {
  id: string;
  name: string;
  tagline: string | null;
  location: string;
  city: string;
  address: string | null;
  mapUrl: string | null;
  description: string | null;
  surface: string;
  size: string;
  dimensions: string | null;
  capacity: string | null;
  pricePerHour: number;
  rating: number;
  featured: boolean;
  isActive: boolean;
  approvalStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  badge: string | null;
  sports: string[];
  amenities: { icon: string; label: string }[];
  images: string[];
  openHour: number;
  closeHour: number;
  owner: { id: string; name: string; email: string; phone: string };
  _count: { bookings: number };
}

interface Turf {
  id: string;
  name: string;
  city: string;
  location: string;
  surface: string;
  pricePerHour: number;
  rating: number;
  featured: boolean;
  isActive: boolean;
  approvalStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  badge: string | null;
  sports: string[];
  images: string[];
  _count: { bookings: number };
  owner: { name: string; email: string; phone?: string };
}

function formatHour(h: number): string {
  const p = h >= 12 ? 'PM' : 'AM';
  const d = h % 12 === 0 ? 12 : h % 12;
  return `${d}:00 ${p}`;
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AdminTurfsPage() {
  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'featured' | 'inactive'>('all');
  const [selectedTurfId, setSelectedTurfId] = useState<string | null>(null);

  const fetchTurfs = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (filter === 'featured') params.set('featured', 'true');
    try {
      const res = await fetch(`/api/admin/turfs?${params}`);
      const data = await res.json();
      let list: Turf[] = data.turfs || [];
      if (filter === 'pending') {
        list = list.filter((t) => t.approvalStatus === 'PENDING_REVIEW');
      } else if (filter === 'approved') {
        list = list.filter((t) => t.approvalStatus === 'APPROVED');
      } else if (filter === 'inactive') {
        list = list.filter((t) => !t.isActive);
      }
      setTurfs(list);
    } catch (err) {
      console.error('Error fetching turfs:', err);
    } finally {
      setLoading(false);
    }
  }, [search, filter]);

  useEffect(() => { fetchTurfs(); }, [fetchTurfs]);

  async function quickToggleFeatured(e: React.MouseEvent, turf: Turf) {
    e.stopPropagation();
    await fetch('/api/admin/turfs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turfId: turf.id, featured: !turf.featured }),
    });
    fetchTurfs();
  }

  async function quickApprove(e: React.MouseEvent, turfId: string) {
    e.stopPropagation();
    await fetch('/api/admin/turfs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turfId, approvalStatus: 'APPROVED' }),
    });
    fetchTurfs();
  }

  async function quickReject(e: React.MouseEvent, turfId: string) {
    e.stopPropagation();
    await fetch('/api/admin/turfs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turfId, approvalStatus: 'REJECTED' }),
    });
    fetchTurfs();
  }

  const pendingCount = turfs.filter((t) => t.approvalStatus === 'PENDING_REVIEW').length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Turfs Directory</h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">Review arena registration requests, manage listings, and set status.</p>
        </div>
        <div className="flex gap-1.5 sm:gap-2 flex-wrap">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'pending', label: `⏳ Requests${pendingCount > 0 ? ` (${pendingCount})` : ''}` },
              { key: 'approved', label: '✅ Approved' },
              { key: 'featured', label: '⭐ Featured' },
              { key: 'inactive', label: '○ Inactive' },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                filter === key
                  ? key === 'pending'
                    ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                    : 'bg-emerald-500 text-slate-950 border-emerald-500'
                  : key === 'pending' && pendingCount > 0
                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-300 hover:bg-amber-500/20'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-emerald-500/40'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search turf name, city, location, owner..."
        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-emerald-500 placeholder:text-slate-500"
      />

      {/* Mobile Cards View (Below md breakpoint) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 animate-pulse h-28" />
          ))
        ) : turfs.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-500 text-sm">
            No turfs found
          </div>
        ) : turfs.map((t) => (
          <div
            key={t.id}
            onClick={() => setSelectedTurfId(t.id)}
            className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 transition-colors cursor-pointer space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-bold text-white text-sm">{t.name}</h3>
                  {t.badge && (
                    <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded-full font-semibold">
                      {t.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5 truncate">{t.location}, {t.city}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Owner: {t.owner.name}</p>
              </div>

              <button
                onClick={(e) => quickToggleFeatured(e, t)}
                className={`text-xl p-1 shrink-0 ${t.featured ? 'text-yellow-400' : 'text-slate-600'}`}
                title={t.featured ? 'Remove featured' : 'Mark featured'}
              >
                {t.featured ? '⭐' : '☆'}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800/80">
              <div className="text-slate-300">
                <span className="text-emerald-400 font-bold">₹{t.pricePerHour}</span>/hr · {t._count.bookings} bookings
              </div>
              <div className="flex items-center gap-1.5">
                {t.approvalStatus === 'PENDING_REVIEW' ? (
                  <button
                    onClick={(e) => { e.stopPropagation(); setSelectedTurfId(t.id); }}
                    className="px-2.5 py-1 text-[11px] rounded-full font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500 hover:text-slate-950 transition-all inline-flex items-center gap-1 cursor-pointer"
                  >
                    📋 Review Turf
                  </button>
                ) : t.approvalStatus === 'REJECTED' ? (
                  <span className="px-2 py-0.5 text-[10px] rounded-full font-bold bg-red-500/10 text-red-400 border border-red-500/30">
                    ❌ Rejected
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 text-[10px] rounded-full font-semibold border ${
                    t.isActive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : 'bg-red-500/10 text-red-400 border-red-500/20'
                  }`}>
                    {t.isActive ? 'Active' : 'Disabled'}
                  </span>
                )}
              </div>
            </div>

            {t.approvalStatus === 'PENDING_REVIEW' && (
              <div className="flex gap-2 pt-2 border-t border-slate-800">
                <button
                  onClick={() => setSelectedTurfId(t.id)}
                  className="flex-1 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/30 font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1"
                >
                  <span>📋</span> Review Turf
                </button>
                <button
                  onClick={(e) => quickApprove(e, t.id)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors cursor-pointer"
                >
                  Approve
                </button>
                <button
                  onClick={(e) => quickReject(e, t.id)}
                  className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/30 font-semibold text-xs hover:bg-red-500/20 transition-colors cursor-pointer"
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300 min-w-175">
            <thead className="bg-slate-950 text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="p-4 font-semibold">Turf</th>
                <th className="p-4 font-semibold">Owner</th>
                <th className="p-4 font-semibold">City</th>
                <th className="p-4 font-semibold">Rate/hr</th>
                <th className="p-4 font-semibold">Bookings</th>
                <th className="p-4 font-semibold">Verification Status</th>
                <th className="p-4 font-semibold">Actions / Featured</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="p-4"><div className="h-4 bg-slate-800 rounded w-full" /></td>
                    ))}
                  </tr>
                ))
              ) : turfs.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-500">No turfs found</td></tr>
              ) : turfs.map((t) => (
                <tr key={t.id}
                  onClick={() => setSelectedTurfId(t.id)}
                  className="hover:bg-slate-800/50 transition-colors cursor-pointer group"
                >
                  <td className="p-4">
                    <div className="font-bold text-white group-hover:text-emerald-400 transition-colors">{t.name}</div>
                    {t.badge && <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded-full font-semibold">{t.badge}</span>}
                  </td>
                  <td className="p-4 text-xs">
                    <p className="text-slate-200">{t.owner.name}</p>
                    <p className="text-slate-500 truncate max-w-30">{t.owner.email}</p>
                  </td>
                  <td className="p-4 text-xs text-slate-300">{t.city}</td>
                  <td className="p-4 font-semibold text-emerald-400">₹{t.pricePerHour}</td>
                  <td className="p-4 text-slate-300">{t._count.bookings}</td>
                  <td className="p-4">
                    {t.approvalStatus === 'PENDING_REVIEW' ? (
                      <button
                        onClick={(e) => { e.stopPropagation(); setSelectedTurfId(t.id); }}
                        className="px-2.5 py-1 text-xs rounded-full font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500 hover:text-slate-950 transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-[0_0_10px_rgba(245,158,11,0.2)]"
                        title="Click to review turf details and specs"
                      >
                        <span>📋</span> Review Turf
                      </button>
                    ) : t.approvalStatus === 'REJECTED' ? (
                      <span className="px-2.5 py-1 text-xs rounded-full font-bold bg-red-500/10 text-red-400 border border-red-500/30 inline-flex items-center gap-1">
                        <span>❌</span> Rejected
                      </span>
                    ) : (
                      <span className={`px-2.5 py-1 text-xs rounded-full font-semibold border ${
                        t.isActive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                      }`}>
                        {t.isActive ? 'Active' : 'Disabled'}
                      </span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      {t.approvalStatus === 'PENDING_REVIEW' ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setSelectedTurfId(t.id)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/30 font-bold text-xs transition-colors cursor-pointer"
                            title="Review Arena Details"
                          >
                            Review Turf
                          </button>
                          <button
                            onClick={(e) => quickApprove(e, t.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                            title="Approve Arena"
                          >
                            Approve
                          </button>
                          <button
                            onClick={(e) => quickReject(e, t.id)}
                            className="px-2 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-semibold text-xs transition-colors cursor-pointer"
                            title="Reject Arena"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={(e) => quickToggleFeatured(e, t)}
                          className={`text-xl transition-transform hover:scale-125 cursor-pointer ${t.featured ? 'text-yellow-400' : 'text-slate-600 hover:text-yellow-400'}`}
                          title={t.featured ? 'Remove from featured' : 'Mark as featured'}
                        >
                          {t.featured ? '⭐' : '☆'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drawer */}
      {selectedTurfId && (
        <TurfDrawer
          turfId={selectedTurfId}
          onClose={() => { setSelectedTurfId(null); fetchTurfs(); }}
        />
      )}
    </div>
  );
}
