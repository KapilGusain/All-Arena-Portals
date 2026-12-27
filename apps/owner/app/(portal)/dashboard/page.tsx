'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useOwnerAuth } from '@/lib/auth-context';
import { getSocket, getSocketToken } from '@/lib/socket';
import {
  AlertIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  ClockIcon,
  TurfIcon,
} from '@/components/Icons';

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
  return new Date(s).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
function formatHour(h: number) {
  const p = h < 12 ? 'AM' : 'PM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${p}`;
}

const statusConfig: Record<string, { dot: string; badge: string; label: string }> = {
  CONFIRMED: {
    dot: 'bg-purple',
    badge: 'text-purple bg-purple-subtle border-purple/30',
    label: 'Confirmed',
  },
  COMPLETED: {
    dot: 'bg-text-secondary',
    badge: 'text-text-secondary bg-elevated border-border',
    label: 'Completed',
  },
  CANCELLED: {
    dot: 'bg-danger',
    badge: 'text-danger bg-danger-subtle border-danger/30',
    label: 'Cancelled',
  },
};

export default function DashboardPage() {
  const router = useRouter();
  const { owner, activeTurfId, refreshSession } = useOwnerAuth();
  const ownerId = owner?.id;
  const [bookings, setBookings] = useState<BookingFromAPI[]>([]);
  const [loading, setLoading] = useState(true);
  const [allTurfs, setAllTurfs] = useState<TurfData[]>([]);
  const [realtimeToast, setRealtimeToast] = useState<string | null>(null);

  const refreshSessionRef = useRef(refreshSession);
  useEffect(() => {
    refreshSessionRef.current = refreshSession;
  }, [refreshSession]);

  const fetchData = useCallback(async (signal?: AbortSignal) => {
    if (!ownerId) return;
    setLoading(true);
    try {
      const [turfRes, meRes] = await Promise.all([
        fetch('/api/turf?all=true', { signal }),
        fetch('/api/auth/me', { signal }),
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
      const fetchedTurfs: TurfData[] = Array.isArray(turfData.turfs)
        ? turfData.turfs.map((t: TurfData) => ({
          id: t.id,
          name: t.name,
          slug: t.slug,
          approvalStatus: t.approvalStatus,
          isActive: t.isActive,
        }))
        : [];
      setAllTurfs(fetchedTurfs);

      const isApprovedStatus =
        fetchedTurfs.some((t) => t.approvalStatus === 'APPROVED') ||
        latestOwnerStatus === 'APPROVED';

      if (isApprovedStatus) {
        const bookingsUrl = activeTurfId
          ? `/api/bookings?turfId=${encodeURIComponent(activeTurfId)}`
          : '/api/bookings';
        const res = await fetch(bookingsUrl, { signal });
        const d = await res.json();
        if (!signal?.aborted) {
          setBookings(d.bookings ?? []);
        }
      } else {
        setBookings([]);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      console.error(err);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [ownerId, activeTurfId]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchData(controller.signal);
    return () => controller.abort();
  }, [fetchData]);

  useEffect(() => {
    if (!ownerId) return;
    const socket = getSocket();
    getSocketToken().then((token) => {
      socket.emit('join_owner_room', { ownerId, token: token || undefined });
    });
    const roomTurfIds = allTurfs.map((t) => t.id);
    roomTurfIds.forEach((tid) => socket.emit('join_turf_room', tid));

    const handleNewBooking = (newBooking: BookingFromAPI) => {
      if (!activeTurfId || newBooking.turfId === activeTurfId) {
        setBookings((prev) => [
          newBooking,
          ...prev.filter((b) => b.id !== newBooking.id && b.bookingRef !== newBooking.bookingRef),
        ]);
      }
      setRealtimeToast(
        `New booking${newBooking.turf?.name ? ` at ${newBooking.turf.name}` : ''} from ${newBooking.userName} (${newBooking.bookingRef}) · ${formatCurrency(
          newBooking.totalAmount
        )}`
      );
      setTimeout(() => setRealtimeToast(null), 6000);
    };

    socket.on('booking_created', handleNewBooking);

    return () => {
      socket.off('booking_created', handleNewBooking);
      socket.emit('leave_owner_room', ownerId);
      roomTurfIds.forEach((tid) => socket.emit('leave_turf_room', tid));
    };
  }, [ownerId, activeTurfId, allTurfs]);

  if (!owner) return null;

  const turfsList = allTurfs.length > 0 ? allTurfs : owner?.turfs ?? [];
  const currentTurf =
    (activeTurfId ? turfsList.find((t) => t.id === activeTurfId) : undefined) ||
    turfsList.find((t) => t.approvalStatus === 'APPROVED') ||
    turfsList[0];
  const isApproved =
    turfsList.some((t) => t.approvalStatus === 'APPROVED') || owner?.status === 'APPROVED';
  const scopedTurfs = activeTurfId ? turfsList.filter((t) => t.id === activeTurfId) : turfsList;
  const pendingTurfs = scopedTurfs.filter((t) => t.approvalStatus === 'PENDING_REVIEW');
  const rejectedTurfs = scopedTurfs.filter((t) => t.approvalStatus === 'REJECTED');
  const noTurf = !loading && turfsList.length === 0;

  const webBaseUrl = (() => {
    const rawEnv = process.env.NEXT_PUBLIC_WEB_URL?.trim().replace(/^['"]|['"]$/g, '').trim();
    const isBrowser = typeof window !== 'undefined';
    const isEnvLocalhost = rawEnv ? /localhost|127\.0\.0\.1/i.test(rawEnv) : false;

    if (rawEnv && !(isBrowser && isEnvLocalhost && !/localhost|127\.0\.0\.1/i.test(window.location.hostname))) {
      const cleaned = rawEnv.replace(/^\/+/, '');
      const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
      try {
        return new URL(withProto).origin;
      } catch {
        return withProto.replace(/\/+$/, '');
      }
    }

    if (isBrowser) {
      const { protocol, hostname } = window.location;
      if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return 'http://localhost:3000';
      }
      if (hostname.startsWith('owner.')) {
        return `${protocol}//${hostname.slice('owner.'.length)}`;
      }
      return `${protocol}//${hostname}`;
    }

    return 'http://localhost:3000';
  })();

  const turfSlugOrId = currentTurf?.slug || currentTurf?.id;
  const bookingPageUrl = turfSlugOrId ? `${webBaseUrl}/turfs/${encodeURIComponent(turfSlugOrId)}` : '#';

  const confirmed = bookings.filter((b) => b.status === 'CONFIRMED');
  const completed = bookings.filter((b) => b.status === 'COMPLETED');
  const totalEarned = completed.reduce((s, b) => s + Math.max(0, b.totalAmount - 20), 0);
  const pendingRevenue = confirmed.reduce((s, b) => s + Math.max(0, b.totalAmount - 20), 0);
  const recent = [...bookings]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const stats = [
    { label: 'Total earned', value: formatCurrency(totalEarned), sub: 'completed bookings' },
    { label: 'Upcoming revenue', value: formatCurrency(pendingRevenue), sub: 'confirmed slots' },
    { label: 'Total bookings', value: String(bookings.length), sub: `${completed.length} completed` },
    { label: 'Confirmed', value: String(confirmed.length), sub: 'active slots' },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 relative">
      {/* Realtime Toast */}
      {realtimeToast && (
        <div className="fixed top-4 right-4 z-50 bg-elevated text-text-primary font-medium text-xs py-2.5 px-4 rounded-lg border border-border flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-purple" aria-hidden="true" />
          <span>{realtimeToast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-border">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-medium text-text-primary">
            Dashboard
          </h1>
          <div className="text-xs text-text-secondary mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-text-primary font-medium">{owner.name}</span>
            {owner.email && <span>{owner.email}</span>}
            <span className="font-mono tabular-nums">{owner.phone}</span>
          </div>
        </div>

        {currentTurf?.name ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-card border border-border rounded-xl p-3 sm:px-4">
            <div className="min-w-0">
              <div className="text-[11px] text-text-muted flex items-center gap-2">
                <span>Arena</span>
                {isApproved && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-purple">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple" aria-hidden="true" />
                    Live
                  </span>
                )}
              </div>
              <div
                className="font-display font-medium text-text-primary text-sm truncate max-w-56"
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
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-accent text-[#111312] font-display font-semibold text-xs hover:bg-[#FF6E73] no-underline cursor-pointer shrink-0"
              title="Open your arena booking page in a new tab"
            >
              <span>Visit booking page</span>
              <ArrowUpRightIcon className="w-3.5 h-3.5" />
            </a>
          </div>
        ) : loading ? (
          <div className="h-14 w-64 bg-card border border-border rounded-xl animate-pulse" />
        ) : null}
      </div>

      {loading && (
        <div className="bg-card border border-border rounded-xl p-5 animate-pulse h-20" />
      )}

      {/* No Turf Setup CTA */}
      {!loading && noTurf && (
        <div className="bg-card border border-border rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center gap-5">
          <div className="w-11 h-11 rounded-xl bg-elevated border border-border flex items-center justify-center text-text-secondary shrink-0">
            <TurfIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 space-y-2">
            <h2 className="font-display font-medium text-text-primary text-lg">
              Register your arena on AllArena
            </h2>
            <p className="text-sm text-text-secondary max-w-xl">
              Add your ground details, surface specs, and hourly pricing to submit for admin approval.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => router.push('/setup-turf')}
                id="btn-setup-turf"
                className="inline-flex items-center gap-2 h-10 px-4 bg-accent text-[#111312] font-display font-semibold text-xs rounded-lg hover:bg-[#FF6E73] cursor-pointer"
              >
                <span>Set up arena</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STATE: Turf PENDING_REVIEW (shown for first or additional pending arenas) */}
      {!loading && pendingTurfs.map((pendingTurf) => (
        <div key={pendingTurf.id} className="bg-card border border-warning/30 rounded-xl p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-elevated border border-warning/30 flex items-center justify-center text-warning shrink-0">
            <ClockIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 space-y-2">
            <h2 className="font-display font-medium text-text-primary text-base">
              Arena registration under review
            </h2>
            <p className="text-sm text-text-secondary">
              Your request to list <span className="font-medium text-text-primary">{pendingTurf.name}</span> is pending verification. This usually takes 1–2 business days.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 h-9 px-3 bg-surface border border-warning/30 rounded-lg text-warning text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-warning" aria-hidden="true" />
                Pending verification
              </span>
              <button
                type="button"
                onClick={() => router.push(`/setup-turf?turfId=${pendingTurf.id}`)}
                className="inline-flex items-center gap-1.5 h-9 px-3 bg-elevated border border-border rounded-lg text-text-primary text-xs font-medium hover:border-white/20 cursor-pointer"
              >
                Edit request
              </button>
            </div>
          </div>
        </div>
      ))}

      {/* STATE: Turf REJECTED (shown for first or additional rejected arenas) */}
      {!loading && rejectedTurfs.map((rejectedTurf) => (
        <div key={rejectedTurf.id} className="bg-card border border-danger/30 rounded-xl p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-danger-subtle border border-danger/30 flex items-center justify-center text-danger shrink-0">
            <AlertIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 space-y-2">
            <h2 className="font-display font-medium text-danger text-base">
              Arena registration rejected
            </h2>
            <p className="text-sm text-text-secondary">
              Your registration for <span className="font-medium text-text-primary">{rejectedTurf.name}</span> was not approved. Update your details and resubmit.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => router.push(`/setup-turf?turfId=${rejectedTurf.id}`)}
                className="inline-flex items-center gap-2 h-10 px-4 bg-accent text-[#111312] font-display font-semibold text-xs rounded-lg hover:bg-[#FF6E73] cursor-pointer"
              >
                Edit and resubmit
              </button>
            </div>
          </div>
        </div>
      ))}

      {/* STATE: Turf APPROVED — KPI Strip */}
      {isApproved && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-card border border-border rounded-xl p-4">
              <div className="text-xs text-text-secondary">{stat.label}</div>
              {loading ? (
                <div className="h-7 w-20 bg-elevated rounded mt-2 animate-pulse" />
              ) : (
                <div className="font-display text-2xl font-medium text-text-primary mt-1 tabular-nums">
                  {stat.value}
                </div>
              )}
              <div className="text-xs text-text-muted mt-1">{stat.sub}</div>
            </div>
          ))}
        </div>
      )}

      {/* STATE: Turf APPROVED — Recent Bookings */}
      {isApproved && (
        <div className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-base font-medium text-text-primary">
              Recent bookings
            </h2>
            <Link
              href="/bookings"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent no-underline hover:underline"
            >
              <span>View all</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-card border border-border rounded-xl p-4 h-16 animate-pulse" />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-8 text-center text-sm text-text-secondary">
              No bookings yet. Share your booking page link so players can reserve slots.
            </div>
          ) : (
            <div className="bg-card border border-border rounded-xl divide-y divide-border overflow-hidden">
              {recent.map((booking) => {
                const cfg = statusConfig[booking.status] ?? statusConfig.COMPLETED;
                return (
                  <div
                    key={booking.id}
                    className="px-4 py-3.5 flex items-center gap-3 hover:bg-elevated/40 transition-colors"
                  >
                    <div className="w-9 h-9 rounded-lg bg-elevated border border-border flex items-center justify-center font-medium text-xs text-text-primary shrink-0">
                      {booking.userName[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-text-primary text-sm truncate">
                          {booking.userName}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${cfg.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
                          {cfg.label}
                        </span>
                      </div>
                      <div className="text-xs text-text-muted mt-0.5 font-mono tabular-nums">
                        {formatDate(booking.date)} · {formatHour(booking.slots[0])} –{' '}
                        {formatHour(booking.slots[booking.slots.length - 1] + 1)}
                      </div>
                    </div>
                    <div className="font-mono font-medium text-text-primary text-sm shrink-0 tabular-nums">
                      {formatCurrency(booking.totalAmount)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
