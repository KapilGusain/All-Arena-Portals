'use client';

import { useState, useEffect, useCallback } from 'react';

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

// ── Turf Detail Drawer ─────────────────────────────────────────────────────────
function TurfDrawer({ turfId, onClose }: { turfId: string; onClose: () => void }) {
  const [turf, setTurf] = useState<TurfDetail | null>(null);
  const [bookings, setBookings] = useState<TurfBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [badge, setBadge] = useState('');

  useEffect(() => {
    fetch(`/api/admin/turfs/${turfId}`)
      .then((r) => r.json())
      .then((d) => {
        setTurf(d.turf);
        setBookings(d.bookings || []);
        setBadge(d.turf?.badge || '');
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error fetching turf detail:', err);
        setLoading(false);
      });
  }, [turfId]);

  async function updateApproval(status: 'APPROVED' | 'REJECTED') {
    if (!turf) return;
    setSaving(true);
    const res = await fetch('/api/admin/turfs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turfId: turf.id, approvalStatus: status }),
    });
    const data = await res.json();
    if (data.success) {
      setTurf({
        ...turf,
        approvalStatus: status,
        isActive: status === 'APPROVED',
      });
    }
    setSaving(false);
  }

  async function toggleField(field: 'featured' | 'isActive') {
    if (!turf) return;
    setSaving(true);
    const res = await fetch('/api/admin/turfs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turfId: turf.id, [field]: !turf[field] }),
    });
    const data = await res.json();
    if (data.success) setTurf({ ...turf, [field]: !turf[field] });
    setSaving(false);
  }

  async function saveBadge() {
    if (!turf) return;
    setSaving(true);
    await fetch('/api/admin/turfs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turfId: turf.id, badge }),
    });
    setSaving(false);
  }

  const totalRevenue = bookings
    .filter((b) => b.status !== 'CANCELLED')
    .reduce((s, b) => s + b.totalAmount, 0);

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div className="relative ml-auto w-full max-w-xl h-full bg-slate-950 border-l border-slate-800 flex flex-col overflow-hidden animate-slide-in-right">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="font-bold text-base sm:text-lg text-white truncate">{loading ? 'Loading...' : turf?.name}</h2>
            {turf?.tagline && <p className="text-xs text-slate-400 truncate mt-0.5">{turf.tagline}</p>}
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0">✕</button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center text-slate-500 text-sm animate-pulse">Loading details...</div>
        ) : turf ? (
          <div className="flex-1 overflow-y-auto">
            {/* Image Gallery */}
            {turf.images && turf.images.length > 0 && (
              <div className="relative bg-slate-900 border-b border-slate-800">
                <div className="relative h-44 sm:h-52 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={turf.images[0]} alt={turf.name} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-linear-to-t from-slate-950 via-slate-950/20 to-transparent" />
                </div>
                {turf.images.length > 1 && (
                  <div className="p-3 flex gap-2 overflow-x-auto bg-slate-950/80 border-t border-slate-800/60">
                    {turf.images.map((img, i) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={i} src={img} alt={`Thumbnail ${i + 1}`} className="w-14 h-14 object-cover rounded-lg border border-slate-700 shrink-0" />
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="p-5 sm:p-6 space-y-6">

              {/* ── Approval Review Banner ──────────────────────────────────── */}
              {turf.approvalStatus === 'PENDING_REVIEW' && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-amber-400 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <span>⏳</span> Registration Request Pending Review
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Pending Verification
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    The owner has submitted this arena for verification. Review the details below. Approving will publish the arena onto AllArena and grant the owner full management access.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <button
                      onClick={() => updateApproval('APPROVED')}
                      disabled={saving}
                      className="flex-1 py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)] cursor-pointer disabled:opacity-50"
                    >
                      {saving ? 'Processing...' : '✅ Approve & List Arena'}
                    </button>
                    <button
                      onClick={() => updateApproval('REJECTED')}
                      disabled={saving}
                      className="py-2.5 px-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-bold text-xs rounded-xl transition-all cursor-pointer disabled:opacity-50"
                    >
                      ❌ Reject
                    </button>
                  </div>
                </div>
              )}

              {turf.approvalStatus === 'REJECTED' && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-red-400 font-bold text-xs flex items-center gap-1.5">
                      <span>⛔</span> Registration Rejected
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">The owner can edit and resubmit their details.</p>
                  </div>
                  <button
                    onClick={() => updateApproval('APPROVED')}
                    disabled={saving}
                    className="py-2 px-3.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30 font-bold text-xs rounded-xl transition-all cursor-pointer shrink-0"
                  >
                    Re-Approve
                  </button>
                </div>
              )}

              {turf.approvalStatus === 'APPROVED' && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                    <span>✅</span> Arena Verified &amp; Approved
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    turf.isActive ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-red-500/20 text-red-300 border-red-500/30'
                  }`}>
                    {turf.isActive ? 'Active on Site' : 'Temporarily Disabled'}
                  </span>
                </div>
              )}

              {/* Quick stats */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {[
                  { label: 'Bookings', value: turf._count.bookings },
                  { label: 'Revenue', value: `₹${totalRevenue.toLocaleString('en-IN')}` },
                  { label: 'Rating', value: `${turf.rating.toFixed(1)} ⭐` },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] text-slate-400 uppercase tracking-wider">{label}</p>
                    <p className="text-white font-extrabold text-base sm:text-lg mt-0.5 truncate">{value}</p>
                  </div>
                ))}
              </div>

              {/* Description */}
              {turf.description && (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">About Arena</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">{turf.description}</p>
                </div>
              )}

              {/* Specifications & Details */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-sm">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Specifications</h4>
                {[
                  { label: '📍 Location', value: `${turf.location}, ${turf.city}` },
                  { label: '🏠 Full Address', value: turf.address || '—' },
                  { label: '🏟️ Surface', value: turf.surface },
                  { label: '📏 Format', value: turf.size },
                  { label: '📐 Dimensions', value: turf.dimensions || '—' },
                  { label: '👥 Capacity', value: turf.capacity || '—' },
                  { label: '💰 Price', value: `₹${turf.pricePerHour}/hr` },
                  { label: '⏰ Hours', value: `${formatHour(turf.openHour)} – ${formatHour(turf.closeHour)}` },
                  { label: '👤 Owner Name', value: turf.owner.name },
                  { label: '📧 Owner Email', value: turf.owner.email },
                  { label: '📞 Owner Phone', value: turf.owner.phone || '—' },
                  { label: '⚽ Sports', value: turf.sports.join(', ') || '—' },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between gap-3 text-xs">
                    <span className="text-slate-400 shrink-0">{label}</span>
                    <span className="text-white font-medium text-right truncate max-w-64">{value}</span>
                  </div>
                ))}
                {turf.mapUrl && (
                  <div className="pt-2 border-t border-slate-800 text-xs">
                    <a href={turf.mapUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline hover:text-emerald-300">
                      📍 Open in Google Maps →
                    </a>
                  </div>
                )}
              </div>

              {/* Amenities */}
              {turf.amenities && turf.amenities.length > 0 && (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Amenities</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {turf.amenities.map((a) => (
                      <span key={a.label} className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs flex items-center gap-1.5">
                        <span>{a.icon}</span>
                        <span>{a.label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Controls */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Admin Controls</h4>

                <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
                  <button
                    onClick={() => toggleField('featured')}
                    disabled={saving}
                    className={`flex-1 py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                      turf.featured
                        ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30 hover:bg-yellow-500/20'
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-yellow-500/30'
                    }`}
                  >
                    {turf.featured ? '⭐ Featured' : '☆ Mark Featured'}
                  </button>
                  <button
                    onClick={() => toggleField('isActive')}
                    disabled={saving}
                    className={`flex-1 py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                      turf.isActive
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30'
                        : 'bg-red-500/10 text-red-400 border-red-500/30 hover:bg-emerald-500/10 hover:text-emerald-400 hover:border-emerald-500/30'
                    }`}
                  >
                    {turf.isActive ? '● Active (Click to Turn Off)' : '○ Disabled (Click to Enable)'}
                  </button>
                </div>

                {/* Badge */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="Custom badge (e.g. Popular, Top Pick)"
                    maxLength={40}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500 placeholder:text-slate-500"
                  />
                  <button
                    onClick={saveBadge}
                    disabled={saving}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0"
                  >
                    {saving ? '...' : 'Save'}
                  </button>
                </div>
              </div>

              {/* Bookings */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Bookings ({bookings.length})</h4>
                {bookings.length === 0 ? (
                  <div className="text-center py-6 text-slate-500 text-xs">No bookings yet</div>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {bookings.map((b) => {
                      const s = [...(b.slots || [])].sort((a, r) => a - r);
                      return (
                        <div key={b.id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-mono font-bold text-emerald-400">{b.bookingRef}</span>
                            <span className={`px-2 py-0.5 rounded-full font-bold border text-[10px] ${
                              b.status === 'CONFIRMED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : b.status === 'COMPLETED' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                              : 'bg-red-500/10 text-red-400 border-red-500/20'
                            }`}>{b.status}</span>
                          </div>
                          <div className="text-slate-300">{b.userName} · {b.userPhone}</div>
                          <div className="text-slate-400 mt-0.5">
                            {b.date} · {s.length > 0 ? `${formatHour(s[0])} – ${formatHour(s[s.length - 1] + 1)}` : '—'} · ₹{b.totalAmount.toLocaleString('en-IN')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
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
                  <span className="px-2 py-0.5 text-[10px] rounded-full font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                    ⏳ Pending Review
                  </span>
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
                  onClick={(e) => quickApprove(e, t.id)}
                  className="flex-1 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors cursor-pointer"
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
                      <span className="px-2.5 py-1 text-xs rounded-full font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30 inline-flex items-center gap-1">
                        <span>⏳</span> Pending Review
                      </span>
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
