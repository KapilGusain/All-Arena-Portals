'use client';

import { useCallback, useEffect, useState } from 'react';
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

// Approval Request Modal

type ApprovalModalState = 'send' | 'pending' | 'rejected' | 'sending' | 'sent';

function ApprovalModal({
  status,
  onClose,
  onSent,
}: {
  status: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [modalState, setModalState] = useState<ApprovalModalState>(
    status === 'PENDING' ? 'pending' : status === 'REJECTED' ? 'rejected' : 'send'
  );
  const [sendError, setSendError] = useState('');

  const handleSendRequest = async () => {
    setModalState('sending');
    setSendError('');
    try {
      const res = await fetch('/api/auth/request-approval', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setSendError(data.error || 'Failed to send request');
        setModalState('send');
        return;
      }
      setModalState('sent');
      onSent();
    } catch {
      setSendError('Network error. Please try again.');
      setModalState('send');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in-up">
      <div className="w-full max-w-sm bg-surface border border-[rgba(255,255,255,0.08)] rounded-2xl p-6 shadow-2xl">

        {/* SEND state */}
        {(modalState === 'send' || modalState === 'sending') && (
          <>
            <div className="text-3xl text-center mb-3">📋</div>
            <h3 className="font-display font-bold text-text-primary text-lg text-center mb-1">
              Send Approval Request
            </h3>
            <p className="text-xs text-text-secondary text-center mb-5 leading-relaxed">
              Before setting up your turf, your account needs to be verified by the admin.
              Your account details will be sent to the admin for review.
            </p>
            {sendError && (
              <div className="mb-4 p-2.5 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-xs">
                ⚠️ {sendError}
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={onClose}
                disabled={modalState === 'sending'}
                className="flex-1 py-2.5 rounded-xl bg-elevated border border-border text-text-secondary text-sm font-semibold hover:text-text-primary transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSendRequest}
                disabled={modalState === 'sending'}
                className="flex-1 py-2.5 rounded-xl bg-accent text-black text-sm font-bold hover:bg-[#1aff88] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {modalState === 'sending' ? 'Sending...' : 'Send Request'}
              </button>
            </div>
          </>
        )}

        {/* SENT success state */}
        {modalState === 'sent' && (
          <>
            <div className="text-3xl text-center mb-3">✅</div>
            <h3 className="font-display font-bold text-accent text-lg text-center mb-2">
              Request Sent!
            </h3>
            <p className="text-xs text-text-secondary text-center mb-5 leading-relaxed">
              You&apos;ll be notified once your account is approved by the admin.
            </p>
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-elevated border border-border text-text-secondary text-sm font-semibold hover:text-text-primary transition-colors cursor-pointer"
            >
              Close
            </button>
          </>
        )}

        {/* PENDING state */}
        {modalState === 'pending' && (
          <>
            <div className="text-3xl text-center mb-3">⏳</div>
            <h3 className="font-display font-bold text-text-primary text-lg text-center mb-2">
              Request Pending
            </h3>
            <p className="text-xs text-text-secondary text-center mb-5 leading-relaxed">
              Your account approval request is under review. Please wait for admin approval.
            </p>
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-elevated border border-border text-text-secondary text-sm font-semibold hover:text-text-primary transition-colors cursor-pointer"
            >
              Close
            </button>
          </>
        )}

        {/* REJECTED state */}
        {modalState === 'rejected' && (
          <>
            <div className="text-3xl text-center mb-3">❌</div>
            <h3 className="font-display font-bold text-danger text-lg text-center mb-2">
              Request Rejected
            </h3>
            <p className="text-xs text-text-secondary text-center mb-5 leading-relaxed">
              Your account approval request was rejected. Please contact support for assistance.
            </p>
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-elevated border border-border text-text-secondary text-sm font-semibold hover:text-text-primary transition-colors cursor-pointer"
            >
              Close
            </button>
          </>
        )}

      </div>
    </div>
  );
}


export default function DashboardPage() {
  const router = useRouter();
  const { owner } = useOwnerAuth();
  const ownerId = owner?.id;
  const [bookings, setBookings] = useState<BookingFromAPI[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasTurf, setHasTurf] = useState<boolean | null>(null);
  const [turfId, setTurfId] = useState<string | null>(null);
  const [realtimeToast, setRealtimeToast] = useState<string | null>(null);
  const [showApprovalModal, setShowApprovalModal] = useState(false);

  const fetchData = useCallback(async () => {
    if (!ownerId) return;
    setLoading(true);
    try {
      const turfRes = await fetch(`/api/turf?ownerId=${ownerId}`);
      const turfData = await turfRes.json();
      const turfExists = !!turfData.turf;
      setHasTurf(turfExists);
      if (turfData.turf?.id) setTurfId(turfData.turf.id);

      if (turfExists) {
        const res = await fetch(`/api/bookings?ownerId=${ownerId}`);
        const d = await res.json();
        setBookings(d.bookings ?? []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [ownerId]); // stable string dep — prevents re-render loops

  useEffect(() => { fetchData(); }, [fetchData]);

  // Realtime Socket listener for incoming bookings
  useEffect(() => {
    if (!ownerId) return;
    const socket = getSocket();
    getSocketToken().then((token) => {
      socket.emit('join_owner_room', { ownerId, token: token || undefined });
    });
    if (turfId) socket.emit('join_turf_room', turfId);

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
      if (turfId) socket.emit('leave_turf_room', turfId);
    };
  }, [ownerId, turfId]);

  if (!owner) return null;

  const ownerStatus = owner.status; // 'PENDING' | 'APPROVED' | 'REJECTED'

  const handleSetupTurfClick = () => {
    if (ownerStatus === 'APPROVED') {
      router.push('/setup-turf');
    } else {
      setShowApprovalModal(true);
    }
  };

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
    { icon: '📋', label: 'Total Bookings', value: String(bookings.length), sub: `${completed.length} completed`, color: 'text-purple', bg: 'bg-purple-subtle border-[rgba(124,77,255,0.2)]' },
    { icon: '✅', label: 'Confirmed', value: String(confirmed.length), sub: 'Active slots', color: 'text-accent', bg: 'bg-card border-border' },
  ];

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto relative">

      {/* Approval Modal */}
      {showApprovalModal && (
        <ApprovalModal
          status={ownerStatus}
          onClose={() => setShowApprovalModal(false)}
          onSent={() => {/* modal shows success state internally */}}
        />
      )}

      {/* Realtime Toast Banner */}
      {realtimeToast && (
        <div className="fixed top-4 right-4 z-50 bg-accent text-black font-extrabold text-sm py-3 px-5 rounded-2xl shadow-[0_8px_30px_rgba(0,230,118,0.4)] border border-white/20 animate-bounce flex items-center gap-2">
          <span>⚡</span>
          <span>{realtimeToast}</span>
        </div>
      )}

      {/* Header */}
      <div className="mb-6 animate-fade-in-up">
        <div className="text-[13px] text-text-secondary mb-1">Welcome back 👋</div>
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-text-primary">
          {owner.name}
        </h1>
        <div className="text-sm text-text-secondary mt-1">{owner.email} · {owner.phone}</div>
      </div>

      {/* No Turf Banner */}
      {!loading && hasTurf === false && (
        <div className="mb-6 bg-accent/5 border border-accent/20 rounded-xl p-5 flex items-start gap-4 animate-fade-in-up">
          <span className="text-3xl shrink-0">🏟️</span>
          <div className="flex-1">
            <div className="font-bold text-accent text-sm mb-1">Set up your turf to get started</div>
            <div className="text-xs text-text-secondary mb-3">
              You don&apos;t have a turf listed yet. Add your turf details so players can discover and book it.
            </div>
            <button
              onClick={handleSetupTurfClick}
              className="inline-flex items-center gap-2 px-4 py-2 bg-accent text-black font-bold text-sm rounded-lg hover:bg-[#1aff88] transition-colors cursor-pointer"
            >
              Set Up My Turf →
            </button>
          </div>
        </div>
      )}

      {/* Stats */}
      {hasTurf && (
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

      {/* Recent Bookings */}
      {hasTurf && (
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
