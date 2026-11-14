'use client';

import { useState, useEffect, useCallback } from 'react';
import TurfDrawer from '@/components/TurfDrawer';

interface Owner {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  turfs: {
    id: string;
    name: string;
    city?: string;
    location?: string;
    approvalStatus?: string;
    isActive: boolean;
    featured: boolean;
    _count: { bookings: number };
  }[];
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  } catch {
    return '—';
  }
}

export default function AdminOwnersPage() {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedTurfId, setSelectedTurfId] = useState<string | null>(null);

  const fetchOwners = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (search) params.set('search', search);
    try {
      const res = await fetch(`/api/admin/owners?${params}`);
      const data = await res.json();
      setOwners(data.owners || []);
    } catch (err) {
      console.error('Error fetching owners:', err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => { fetchOwners(); }, [fetchOwners]);

  async function updateStatus(ownerId: string, status: 'APPROVED' | 'REJECTED') {
    setUpdatingId(ownerId);
    await fetch('/api/admin/owners', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerId, status }),
    });
    fetchOwners();
    setUpdatingId(null);
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Turf Owners</h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">Approve, reject, and review owner accounts.</p>
        </div>
        <div className="flex gap-1.5 sm:gap-2 flex-wrap">
          {['', 'PENDING', 'APPROVED', 'REJECTED'].map((s) => (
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
        placeholder="Search by name, email, or phone..."
        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-emerald-500 placeholder:text-slate-500"
      />

      {/* List */}
      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 animate-pulse h-24" />
          ))
        ) : owners.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-slate-500 text-sm">
            No owners found
          </div>
        ) : owners.map((owner) => {
          const isExpanded = expandedId === owner.id;
          const totalBookings = owner.turfs.reduce((s, t) => s + t._count.bookings, 0);
          return (
            <div key={owner.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden transition-colors hover:border-slate-700">
              {/* Main row */}
              <div
                className="p-4 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                onClick={() => setExpandedId(isExpanded ? null : owner.id)}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Avatar */}
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 font-bold text-sm flex items-center justify-center shrink-0 border border-emerald-500/20">
                    {owner.name[0]?.toUpperCase() || 'O'}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-white text-sm truncate">{owner.name}</p>
                      <span className={`px-2 py-0.5 text-[10px] rounded-full font-semibold border shrink-0 ${
                        owner.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : owner.status === 'PENDING' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                      }`}>{owner.status}</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{owner.email} · {owner.phone}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/80">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{owner.turfs.length} turf{owner.turfs.length !== 1 ? 's' : ''}</span>
                    <span>·</span>
                    <span>{totalBookings} booking{totalBookings !== 1 ? 's' : ''}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {owner.turfs?.some((t) => t.approvalStatus === 'PENDING_REVIEW') && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const pt = owner.turfs.find((t) => t.approvalStatus === 'PENDING_REVIEW');
                          if (pt) setSelectedTurfId(pt.id);
                        }}
                        className="px-2.5 py-1.5 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-bold text-xs rounded-lg border border-amber-500/40 transition-colors cursor-pointer flex items-center gap-1"
                        title="Review full arena details"
                      >
                        <span>📋</span> Review Turf
                      </button>
                    )}
                    {owner.status === 'PENDING' && (
                      <>
                        <button
                          onClick={(e) => { e.stopPropagation(); updateStatus(owner.id, 'APPROVED'); }}
                          disabled={updatingId === owner.id}
                          className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); updateStatus(owner.id, 'REJECTED'); }}
                          disabled={updatingId === owner.id}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-red-500/10 hover:text-red-400 border border-slate-700 text-slate-300 font-medium text-xs rounded-lg transition-colors cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {owner.status === 'APPROVED' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); updateStatus(owner.id, 'REJECTED'); }}
                        disabled={updatingId === owner.id}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-red-500/10 hover:text-red-400 border border-slate-700 text-slate-300 text-xs rounded-lg transition-colors cursor-pointer"
                      >
                        Suspend
                      </button>
                    )}
                    {owner.status === 'REJECTED' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); updateStatus(owner.id, 'APPROVED'); }}
                        disabled={updatingId === owner.id}
                        className="px-3 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs rounded-lg transition-colors cursor-pointer"
                      >
                        Re-approve
                      </button>
                    )}
                    <span className="text-slate-500 text-sm leading-none pl-1">{isExpanded ? '▲' : '▼'}</span>
                  </div>
                </div>
              </div>

              {/* Expanded: turfs */}
              {isExpanded && (
                <div className="border-t border-slate-800 p-4 bg-slate-950/40">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Turfs ({owner.turfs.length})</h4>
                  {owner.turfs.length === 0 ? (
                    <p className="text-slate-500 text-xs">No turfs registered yet</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {owner.turfs.map((t) => (
                        <div key={t.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-white">{t.name}</p>
                            <p className="text-slate-400 mt-0.5">{t._count.bookings} bookings</p>
                          </div>
                          <div className="flex gap-1.5 items-center shrink-0">
                            {t.featured && <span className="text-yellow-400 text-base" title="Featured">⭐</span>}
                            <span className={`px-2 py-0.5 rounded-full font-bold border text-[10px] ${
                              t.isActive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : 'bg-red-500/10 text-red-400 border-red-500/20'
                            }`}>{t.isActive ? 'Active' : 'Off'}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-slate-500 text-[10px] mt-3">
                    Member since {formatDate(owner.createdAt)}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Turf Review Drawer */}
      {selectedTurfId && (
        <TurfDrawer
          turfId={selectedTurfId}
          onClose={() => { setSelectedTurfId(null); fetchOwners(); }}
          onUpdated={fetchOwners}
        />
      )}
    </div>
  );
}
