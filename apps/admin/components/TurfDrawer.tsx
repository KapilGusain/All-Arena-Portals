'use client';

import { useState, useEffect } from 'react';

export interface TurfBooking {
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

export interface TurfDetail {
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

function formatHour(h: number): string {
  const p = h >= 12 ? 'PM' : 'AM';
  const d = h % 12 === 0 ? 12 : h % 12;
  return `${d}:00 ${p}`;
}

const isVideoUrl = (url: string) => {
  return /\.(mp4|webm|mov|mkv|avi|m4v)/i.test(url) || url.includes('/video/upload/');
};

export default function TurfDrawer({
  turfId,
  onClose,
  onUpdated,
}: {
  turfId: string;
  onClose: () => void;
  onUpdated?: () => void;
}) {
  const [turf, setTurf] = useState<TurfDetail | null>(null);
  const [bookings, setBookings] = useState<TurfBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [badge, setBadge] = useState('');
  const [selectedMediaIdx, setSelectedMediaIdx] = useState(0);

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
      if (onUpdated) onUpdated();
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
    if (data.success) {
      setTurf({ ...turf, [field]: !turf[field] });
      if (onUpdated) onUpdated();
    }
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
    if (onUpdated) onUpdated();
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
            {/* Media Gallery */}
            {turf.images && turf.images.length > 0 && (
              <div className="relative bg-slate-900 border-b border-slate-800">
                <div className="relative h-44 sm:h-56 overflow-hidden bg-black flex items-center justify-center">
                  {isVideoUrl(turf.images[selectedMediaIdx] || turf.images[0]) ? (
                    <video
                      key={turf.images[selectedMediaIdx] || turf.images[0]}
                      src={turf.images[selectedMediaIdx] || turf.images[0]}
                      controls
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={turf.images[selectedMediaIdx] || turf.images[0]}
                        alt={turf.name}
                        className="w-full h-full object-contain"
                      />
                      <div className="absolute inset-0 bg-linear-to-t from-slate-950 via-slate-950/20 to-transparent pointer-events-none" />
                    </>
                  )}
                </div>
                {turf.images.length > 1 && (
                  <div className="p-2.5 flex gap-2 overflow-x-auto bg-slate-950/80 border-t border-slate-800/60">
                    {turf.images.map((mediaUrl, i) => {
                      const isVid = isVideoUrl(mediaUrl);
                      const isSelected = (selectedMediaIdx === i);
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setSelectedMediaIdx(i)}
                          className={`relative w-14 h-14 rounded-lg overflow-hidden border shrink-0 transition-all cursor-pointer ${
                            isSelected ? 'border-emerald-400 ring-2 ring-emerald-400/30' : 'border-slate-700 opacity-70 hover:opacity-100'
                          }`}
                        >
                          {isVid ? (
                            <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                              <span className="text-xs">🎥</span>
                            </div>
                          ) : (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={mediaUrl} alt={`Thumbnail ${i + 1}`} className="w-full h-full object-cover" />
                          )}
                          <span className="absolute bottom-0.5 right-0.5 bg-black/70 text-[9px] px-1 rounded text-white font-mono">
                            {isVid ? 'vid' : i + 1}
                          </span>
                        </button>
                      );
                    })}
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
                      <span>⏳</span> Registration Request — Review Turf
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
