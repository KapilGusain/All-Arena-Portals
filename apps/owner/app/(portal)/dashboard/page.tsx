'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useOwnerAuth } from '@/lib/auth-context';
import { getSocket, getSocketToken } from '@/lib/socket';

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

interface TurfData {
  id: string;
  name: string;
  slug?: string | null;
  approvalStatus: string;
  isActive: boolean;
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
  const router = useRouter();
  const { owner, refreshSession } = useOwnerAuth();
  const ownerId = owner?.id;
  const [bookings, setBookings] = useState<BookingFromAPI[]>([]);
  const [loading, setLoading] = useState(true);
  const [turf, setTurf] = useState<TurfData | null | undefined>(undefined); // undefined = not loaded yet
  const [realtimeToast, setRealtimeToast] = useState<string | null>(null);

  const refreshSessionRef = useRef(refreshSession);
  refreshSessionRef.current = refreshSession;

  const fetchData = useCallback(async () => {
    if (!ownerId) return;
    setLoading(true);
    try {
      const [turfRes, meRes] = await Promise.all([
        fetch(`/api/turf?ownerId=${ownerId}`),
        fetch('/api/auth/me'),
      ]);

      let latestOwnerStatus: string | undefined;
      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData.owner) {
          refreshSessionRef.current(meData.owner);
          latestOwnerStatus = meData.owner.status;
        }
      }

      const turfData = await turfRes.json();
      const fetchedTurf: TurfData | null = turfData.turf
        ? {
            id: turfData.turf.id,
            name: turfData.turf.name,
            slug: turfData.turf.slug,
            approvalStatus: turfData.turf.approvalStatus,
            isActive: turfData.turf.isActive,
          }
        : null;
      setTurf(fetchedTurf);

      if (fetchedTurf) {
        refreshSessionRef.current({
          turfs: [
            {
              id: fetchedTurf.id,
              name: fetchedTurf.name,
              slug: fetchedTurf.slug,
              approvalStatus: fetchedTurf.approvalStatus,
              isActive: fetchedTurf.isActive,
            },
          ],
        });
      }

      const isApprovedStatus =
        fetchedTurf?.approvalStatus === 'APPROVED' || latestOwnerStatus === 'APPROVED';

      if (isApprovedStatus) {
        const res = await fetch(`/api/bookings?ownerId=${ownerId}`);
        const d = await res.json();
        setBookings(d.bookings ?? []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
    // Only re-fetch when ownerId changes (not on every refreshSession/owner state update)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Realtime Socket listener for incoming bookings
  useEffect(() => {
    if (!ownerId) return;
    const socket = getSocket();
    getSocketToken().then((token) => {
      socket.emit('join_owner_room', { ownerId, token: token || undefined });
    });
    if (turf?.id) socket.emit('join_turf_room', turf.id);

    const handleNewBooking = (newBooking: any) => {
      console.log('⚡ [Owner Socket] Realtime booking received:', newBooking);
      setBookings((prev) => [
        newBooking,
        ...prev.filter((b) => b.id !== newBooking.id && b.bookingRef !== newBooking.bookingRef),
      ]);
      setRealtimeToast(`⚡ New Realtime Booking! ${newBooking.userName} (${newBooking.bookingRef}) - ₹${newBooking.totalAmount}`);
      setTimeout(() => setRealtimeToast(null), 6000);
    };

    socket.on('booking_created', handleNewBooking);

    return () => {
      socket.off('booking_created', handleNewBooking);
      socket.emit('leave_owner_room', ownerId);
      if (turf?.id) socket.emit('leave_turf_room', turf.id);
    };
  }, [ownerId, turf?.id]);

  if (!owner) return null;

  const currentTurf = turf || owner?.turfs?.[0];
  const turfApprovalStatus = currentTurf?.approvalStatus;
  const isApproved = turfApprovalStatus === 'APPROVED' || owner?.status === 'APPROVED';
  const isPending = turfApprovalStatus === 'PENDING_REVIEW' && !isApproved;
  const isRejected = turfApprovalStatus === 'REJECTED' && !isApproved;
  const noTurf = turf === null && (!owner?.turfs || owner.turfs.length === 0);

  const webBaseUrl =
    process.env.NEXT_PUBLIC_WEB_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? 'http://localhost:3000'
      : typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.hostname}:3000`
      : 'http://localhost:3000');

  const turfSlugOrId = currentTurf?.slug || currentTurf?.id;
  const bookingPageUrl = turfSlugOrId
    ? `${webBaseUrl}/turfs/${encodeURIComponent(turfSlugOrId)}`
    : '#';

  const confirmed = bookings.filter((b) => b.status === 'CONFIRMED');
  const completed = bookings.filter((b) => b.status === 'COMPLETED');
  const totalEarned = completed.reduce((s, b) => s + b.totalAmount, 0);
  const pendingRevenue = confirmed.reduce((s, b) => s + b.totalAmount, 0);
  const recent = [...bookings]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const stats = [
    { icon: '💰', label: 'Total Earned', value: formatCurrency(totalEarned), sub: 'Completed bookings', color: 'text-accent', bg: 'bg-accent-subtle border-border-accent' },
    { icon: '⏳', label: 'Upcoming Revenue', value: formatCurrency(pendingRevenue), sub: 'Confirmed bookings', color: 'text-warning', bg: 'bg-[rgba(255,215,64,0.06)] border-[rgba(255,215,64,0.2)]' },
    { icon: '📋', label: 'Total Bookings', value: String(bookings.length), sub: `${completed.length} completed`, color: 'text-purple', bg: 'bg-purple-subtle border-[rgba(255,184,107,0.2)]' },
    { icon: '✅', label: 'Confirmed', value: String(confirmed.length), sub: 'Active slots', color: 'text-accent', bg: 'bg-card border-border' },
  ];

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto relative">

      {/* Realtime Toast Banner */}
      {realtimeToast && (
        <div className="fixed top-4 right-4 z-50 bg-accent text-white font-extrabold text-sm py-3 px-5 rounded-2xl shadow-[0_8px_30px_rgba(255,90,95,0.4)] border border-white/20 animate-bounce flex items-center gap-2">
          <span>⚡</span>
          <span>{realtimeToast}</span>
        </div>
      )}

      {/* Header */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-fade-in-up">
        <div>
          <div className="text-[13px] text-text-secondary mb-1">Welcome back 👋</div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-text-primary">
            {owner.name}
          </h1>
          <div className="text-sm text-text-secondary mt-1">{owner.email} · {owner.phone}</div>
        </div>

        {/* Right side: Turf Name & Visit Booking Page Button */}
        {currentTurf?.name ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-card border border-border rounded-2xl p-3 sm:px-4 sm:py-3 shadow-sm">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-text-muted font-bold flex items-center gap-1.5">
                <span>🏟️</span>
                <span>Arena</span>
                {isApproved && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-accent/10 text-accent border border-accent/20">
                    Live
                  </span>
                )}
              </div>
              <div
                className="font-display font-bold text-text-primary text-base sm:text-lg truncate max-w-[200px] sm:max-w-[260px]"
                title={currentTurf.name}
              >
                {currentTurf.name}
              </div>
            </div>

            <a
              href={bookingPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              id="btn-visit-turf-booking"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-white font-display font-bold text-xs sm:text-sm hover:bg-[#FF7A7F] transition-all shadow-[0_4px_16px_rgba(255,90,95,0.25)] no-underline cursor-pointer shrink-0"
              title="Open your turf booking page in a new tab"
            >
              <span>Visit Booking Page</span>
              <span className="text-sm font-black">↗</span>
            </a>
          </div>
        ) : loading ? (
          <div className="h-14 w-64 bg-elevated border border-border rounded-2xl animate-pulse" />
        ) : null}
      </div>

      {/* Loading skeleton for turf status area */}
      {loading && (
        <div className="mb-6 bg-elevated border border-border rounded-xl p-5 animate-pulse h-20" />
      )}

      {/* STATE: No Turf — Setup CTA */}
      {!loading && noTurf && (
        <div className="mb-6 bg-accent/5 border border-accent/20 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center gap-5 animate-fade-in-up">
          <div className="text-5xl shrink-0">🏟️</div>
          <div className="flex-1">
            <div className="font-bold text-accent text-lg mb-1">Get Your Arena on AllArena</div>
            <div className="text-sm text-text-secondary mb-4">
              Register your sports arena so players can discover and book it. Fill in your arena details and submit for admin approval.
            </div>
            <button
              onClick={() => router.push('/setup-turf')}
              id="btn-setup-turf"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-accent text-white font-bold text-sm rounded-xl hover:bg-[#FF7A7F] transition-colors shadow-[0_4px_20px_rgba(255,90,95,0.25)] cursor-pointer"
            >
              🚀 Set Up Your Turf
            </button>
          </div>
        </div>
      )}

      {/* STATE: Turf PENDING_REVIEW */}
      {!loading && isPending && (
        <div className="mb-6 bg-amber-500/5 border border-amber-500/20 rounded-xl p-6 animate-fade-in-up">
          <div className="flex items-start gap-4">
            <div className="text-4xl shrink-0">⏳</div>
            <div className="flex-1">
              <div className="font-bold text-amber-400 mb-1">Arena Registration Under Review</div>
              <div className="text-sm text-text-secondary mb-1">
                Your request to register <span className="font-semibold text-text-primary">{turf?.name}</span> has been sent to the admin.
              </div>
              <div className="text-xs text-text-muted mb-4">
                You&apos;ll be notified once your arena is approved. This usually takes 1–2 business days.
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400 text-sm font-semibold">
                  🕐 Request sent for verification
                </div>
                <button
                  onClick={() => router.push('/setup-turf')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-elevated border border-border rounded-xl text-text-secondary text-sm font-semibold hover:border-amber-500/40 hover:text-amber-400 transition-colors cursor-pointer"
                >
                  ✏️ Edit Request
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STATE: Turf REJECTED */}
      {!loading && isRejected && (
        <div className="mb-6 bg-red-500/5 border border-red-500/20 rounded-xl p-6 animate-fade-in-up">
          <div className="flex items-start gap-4">
            <div className="text-4xl shrink-0">❌</div>
            <div className="flex-1">
              <div className="font-bold text-red-400 mb-1">Arena Registration Rejected</div>
              <div className="text-sm text-text-secondary mb-4">
                Your arena registration for <span className="font-semibold text-text-primary">{turf?.name}</span> was reviewed and rejected by the admin. Please update your details and resubmit.
              </div>
              <button
                onClick={() => router.push('/setup-turf')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-accent text-white font-bold text-sm rounded-xl hover:bg-[#FF7A7F] transition-colors cursor-pointer"
              >
                ✏️ Edit &amp; Resubmit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STATE: Turf APPROVED — Stats */}
      {isApproved && (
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
      )}

      {/* STATE: Turf APPROVED — Recent Bookings */}
      {isApproved && (
        <div className="animate-fade-in-up delay-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold">📅 Recent Bookings</h2>
            <a href="/bookings" className="text-xs font-semibold text-accent no-underline hover:underline">
              View all →
            </a>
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
              <div className="text-text-muted text-sm">No bookings yet. Share your turf link so players can find you!</div>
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
      )}
    </div>
  );
}
