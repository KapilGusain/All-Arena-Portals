'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/ui/Navbar';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { formatHourRange, DEFAULT_TURF_IMAGE, slugify, formatCurrency, formatDate, formatHour } from '@/lib/utils';
import { ImProfile } from "react-icons/im";

// Types

interface BookingFromDB {
  id: string;
  bookingRef: string;
  turfId: string;
  turf: { id?: string; name: string; location: string; images: string[]; city: string; slug?: string | null; mapUrl?: string | null } | null;
  userName: string;
  userPhone: string;
  date: string;
  slots: number[];
  totalAmount: number;
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

// Password Strength Helper

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: '' };
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  if (s <= 1) return { score: s, label: 'Weak', color: '#ff5252' };
  if (s <= 2) return { score: s, label: 'Fair', color: '#ffb300' };
  if (s <= 3) return { score: s, label: 'Good', color: '#64b5f6' };
  return { score: s, label: 'Strong', color: '#FF5A5F' };
}

// StatusBadge

function StatusBadge({ status }: { status: string }) {
  const styles =
    status === 'CONFIRMED' ? 'bg-accent/10 text-accent border-accent/30'
      : status === 'COMPLETED' ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
        : 'bg-red-500/10 text-red-400 border-red-500/30';
  return (
    <span className={`inline-block px-2.5 py-1 text-[10px] font-bold rounded-full border ${styles}`}>
      {status === 'CONFIRMED' ? '✅ CONFIRMED' : status === 'COMPLETED' ? '🏁 COMPLETED' : '❌ CANCELLED'}
    </span>
  );
}

// CancelBookingModal

function CancelBookingModal({
  booking,
  onClose,
  onCancelled,
}: {
  booking: BookingFromDB;
  onClose: () => void;
  onCancelled: (id: string) => void;
}) {
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  // Determine refund eligibility
  const bookingStartDateTime = (() => {
    const earliest = Math.min(...booking.slots);
    const [year, month, day] = booking.date.split('-').map(Number);
    return new Date(year, month - 1, day, earliest, 0, 0);
  })();
  const hoursUntil = (bookingStartDateTime.getTime() - Date.now()) / (1000 * 60 * 60);
  const refundEligible = hoursUntil >= 3;

  const handleConfirm = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      const res = await fetch(`/api/bookings/${booking.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      });
      const data = await res.json();
      if (!res.ok) { setCancelError(data.error || 'Failed to cancel'); setCancelling(false); return; }
      onCancelled(booking.id);
      onClose();
    } catch {
      setCancelError('Network error. Please try again.');
      setCancelling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-sm bg-card border border-border rounded-2xl p-5 shadow-2xl">
        <div className="text-2xl mb-3 text-center">⚠️</div>
        <h3 className="font-display font-bold text-white text-lg text-center mb-1">Cancel Booking?</h3>
        <p className="text-xs text-text-secondary text-center mb-4">
          {booking.turf?.name ?? 'Sports Turf'} · {booking.date}
        </p>

        {/* Refund Policy */}
        <div className="bg-elevated border border-border/60 rounded-xl p-3.5 mb-4 space-y-2">
          <p className="text-[11px] font-bold text-text-primary">💰 Refund Policy</p>
          <p className="text-[11px] text-text-secondary leading-relaxed">
            Money will be refunded only if cancelled at least 3 hours before the booking time.
            If cancelled within 3 hours of the booking, no refund will be issued.
          </p>
          <div className={`mt-2 text-[11px] font-bold px-3 py-1.5 rounded-lg border ${refundEligible
            ? 'bg-accent/10 border-accent/30 text-accent'
            : 'bg-red-500/10 border-red-500/30 text-red-400'
            }`}>
            {refundEligible ? '✅ Eligible for refund' : '❌ Not eligible for refund (within 3-hour window)'}
          </div>
        </div>

        {/* Booking Ref */}
        <div className="grid grid-cols-2 gap-2 mb-4 text-[11px]">
          <div className="bg-elevated border border-border/60 rounded-lg p-2">
            <p className="text-text-secondary mb-0.5">Ref</p>
            <p className="font-mono font-bold text-accent">{booking.bookingRef}</p>
          </div>
          <div className="bg-elevated border border-border/60 rounded-lg p-2">
            <p className="text-text-secondary mb-0.5">Slots</p>
            <p className="font-semibold text-text-primary">{booking.slots.map(formatHourRange).join(', ')}</p>
          </div>
        </div>

        {cancelError && (
          <div className="mb-3 p-2.5 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-xs">
            ⚠️ {cancelError}
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={onClose}
            disabled={cancelling}
            className="flex-1 py-2.5 rounded-xl bg-elevated border border-border text-text-secondary text-sm font-semibold hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
          >
            Keep Booking
          </button>
          <button
            onClick={handleConfirm}
            disabled={cancelling}
            className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-400 text-white text-sm font-bold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </div>
  );
}

// BookingCard

function BookingCard({ b, onCancel }: { b: BookingFromDB; onCancel?: (b: BookingFromDB) => void }) {
  const [copyToast, setCopyToast] = useState(false);
  const rawImage = b.turf?.images?.[0]?.trim() || DEFAULT_TURF_IMAGE;
  const [imgSrc, setImgSrc] = useState(rawImage);
  const turfName = b.turf?.name ?? 'Sports Turf';
  const location = b.turf?.location ?? '';
  const mapUrl = b.turf?.mapUrl ?? '';
  const locationLink = mapUrl || (location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${turfName} ${location}`)}` : '');
  const turfSlug = b.turf?.slug || (b.turf?.name ? slugify(b.turf.name) : b.turfId);
  const turfUrl = `/turfs/${turfSlug}`;

  // Check if the booking's last slot has already ended
  const isEnded = (() => {
    if (!b.slots.length) return false;
    const lastSlot = Math.max(...b.slots);
    const [year, month, day] = b.date.split('-').map(Number);
    const endTime = new Date(year, month - 1, day, lastSlot + 1, 0, 0);
    return endTime <= new Date();
  })();

  // Treat past CONFIRMED bookings as COMPLETED for display
  const displayStatus = b.status === 'CONFIRMED' && isEnded ? 'COMPLETED' : b.status;

  const sortedSlots = [...b.slots].sort((a, b) => a - b);
  const timeDisplay =
    sortedSlots.length === 1
      ? `${formatHour(sortedSlots[0])} – ${formatHour(sortedSlots[0] + 1)}`
      : sortedSlots.length > 1
        ? `${formatHour(sortedSlots[0])} – ${formatHour(sortedSlots[sortedSlots.length - 1] + 1)} (${sortedSlots.length} hrs)`
        : '—';

  const formattedShareMessage = [
    `⚽ *Booking Confirmed!*`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `🏟️ *Venue:* ${turfName}`,
    location ? (locationLink ? `📍 *Location:* ${location}\n🗺️ *Location Link:* ${locationLink}` : `📍 *Location:* ${location}`) : '',
    `📅 *Date:* ${b.date ? formatDate(b.date) : '—'}`,
    `⏰ *Time Slot:* ${timeDisplay}`,
    b.userName ? `👤 *Booked By:* ${b.userName}` : '',
    `🎫 *Booking ID:* ${b.bookingRef}`,
    `💰 *Total Amount:* ${formatCurrency(b.totalAmount)}`,
    `⚡ *Status:* ${displayStatus === 'CONFIRMED' ? 'Confirmed & Locked' : displayStatus}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `Show this booking reference upon arrival at the venue.`,
    `Book your games on AllArena! 🚀`,
  ].filter(Boolean).join('\n');

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Booking Confirmed: ${turfName} (${b.bookingRef})`,
          text: formattedShareMessage,
        });
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          if (navigator.clipboard) {
            await navigator.clipboard.writeText(formattedShareMessage);
            setCopyToast(true);
            setTimeout(() => setCopyToast(false), 3000);
          }
        }
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(formattedShareMessage);
      setCopyToast(true);
      setTimeout(() => setCopyToast(false), 3000);
    }
  };

  return (
    <div className="bg-elevated border border-border rounded-2xl overflow-hidden shadow-lg animate-fade-in">
      <Link
        href={turfUrl}
        className="block relative h-32 overflow-hidden bg-[#0a0d14] cursor-pointer group"
        title="Open turf details"
      >
        <div
          className="absolute inset-0 bg-center bg-cover blur-lg opacity-25 scale-110 pointer-events-none"
          style={{ backgroundImage: `url(${imgSrc})` }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt={b.turf?.name ?? 'Turf'}
          onError={() => setImgSrc(DEFAULT_TURF_IMAGE)}
          className="relative z-1 w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/30 to-transparent z-2" />
        <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between z-3">
          <div>
            <p className="font-display font-extrabold text-white text-sm leading-tight group-hover:text-accent transition-colors">
              {b.turf?.name ?? 'Sports Turf'} →
            </p>
            <p className="text-[11px] text-text-secondary mt-0.5">📍 {b.turf?.location ?? 'Location'}</p>
          </div>
          <StatusBadge status={displayStatus} />
        </div>
      </Link>
      <div className="p-3.5 space-y-2.5">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-card border border-border/60 rounded-xl p-2.5">
            <p className="text-text-secondary text-[10px] mb-0.5">Booking Ref</p>
            <p className="font-mono font-bold text-accent text-sm">{b.bookingRef}</p>
          </div>
          <div className="bg-card border border-border/60 rounded-xl p-2.5">
            <p className="text-text-secondary text-[10px] mb-0.5">Date</p>
            <p className="font-semibold text-text-primary text-sm">📅 {b.date}</p>
          </div>
        </div>
        <div className="bg-card border border-border/60 rounded-xl p-2.5">
          <p className="text-text-secondary text-[10px] mb-1.5 font-semibold">⏰ Time Slot(s)</p>
          <div className="flex flex-wrap gap-1.5">
            {b.slots.map((slot) => (
              <span key={slot}
                className="bg-accent/10 border border-accent/30 text-accent font-semibold px-2 py-0.5 rounded-md text-[11px] font-mono">
                {formatHourRange(slot)}
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between pt-1 border-t border-border/40 text-xs">
          <span className="text-text-secondary">Amount Paid</span>
          <span className="font-display font-extrabold text-white">₹{b.totalAmount.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/40">
          <Link
            href={turfUrl}
            className="flex-1 min-w-30 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-accent/15 border border-accent/30 text-accent font-semibold text-xs hover:bg-accent hover:text-white transition-all cursor-pointer no-underline"
          >
            <span>🏟️</span> Open Arena Page
          </Link>

          <button
            type="button"
            className="flex-1 min-w-30 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-elevated border border-border text-text-primary hover:border-accent hover:text-accent font-semibold text-xs transition-all cursor-pointer"
            onClick={handleShare}
            id={`share-booking-btn-${b.id}`}
            title="Share full booking details"
          >
            <span>{copyToast ? '✅ Copied!' : '📤 Share Details'}</span>
          </button>

          {displayStatus === 'CONFIRMED' && !isEnded && onCancel && (
            <button
              onClick={() => onCancel(b)}
              className="py-2 px-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 text-xs font-semibold hover:bg-red-500/20 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// StatCard

function StatCard({ icon, label, value, sub }: { icon: string; label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-elevated border border-border rounded-2xl p-4 flex items-start gap-3">
      <div className="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center text-xl shrink-0">{icon}</div>
      <div>
        <p className="text-[11px] text-text-secondary uppercase tracking-wider font-semibold">{label}</p>
        <p className="font-display font-extrabold text-white text-xl leading-tight">{value}</p>
        {sub && <p className="text-[11px] text-text-secondary mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// Unauthenticated guard — with guest booking lookup

function UnauthenticatedView() {
  const [phone, setPhone] = useState('');
  const [ref, setRef] = useState('');
  const [looking, setLooking] = useState(false);
  const [lookupResult, setLookupResult] = useState<BookingFromDB | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [copyToast, setCopyToast] = useState(false);

  const handleShareLookup = async () => {
    if (!lookupResult) return;
    const turfName = lookupResult.turf?.name ?? 'Sports Turf';
    const location = lookupResult.turf?.location ?? '';
    const mapUrl = lookupResult.turf?.mapUrl ?? '';
    const locationLink = mapUrl || (location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${turfName} ${location}`)}` : '');
    const sortedSlots = [...lookupResult.slots].sort((a, b) => a - b);
    const timeDisplay =
      sortedSlots.length === 1
        ? `${formatHour(sortedSlots[0])} – ${formatHour(sortedSlots[0] + 1)}`
        : sortedSlots.length > 1
          ? `${formatHour(sortedSlots[0])} – ${formatHour(sortedSlots[sortedSlots.length - 1] + 1)} (${sortedSlots.length} hrs)`
          : '—';

    const shareText = [
      `⚽ *Booking Confirmed!*`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `🏟️ *Venue:* ${turfName}`,
      location ? (locationLink ? `📍 *Location:* ${location}\n🗺️ *Location Link:* ${locationLink}` : `📍 *Location:* ${location}`) : '',
      `📅 *Date:* ${lookupResult.date ? formatDate(lookupResult.date) : '—'}`,
      `⏰ *Time Slot:* ${timeDisplay}`,
      lookupResult.userName ? `👤 *Booked By:* ${lookupResult.userName}` : '',
      `🎫 *Booking ID:* ${lookupResult.bookingRef}`,
      `💰 *Total Amount:* ${formatCurrency(lookupResult.totalAmount)}`,
      `⚡ *Status:* Confirmed`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `Show this booking reference upon arrival at the venue.`,
      `Book your games on AllArena! 🚀`,
    ].filter(Boolean).join('\n');

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Booking Confirmed: ${turfName} (${lookupResult.bookingRef})`,
          text: shareText,
        });
      } catch (err: any) {
        if (err?.name !== 'AbortError' && navigator.clipboard) {
          await navigator.clipboard.writeText(shareText);
          setCopyToast(true);
          setTimeout(() => setCopyToast(false), 3000);
        }
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareText);
      setCopyToast(true);
      setTimeout(() => setCopyToast(false), 3000);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    if (!phone.trim() || !ref.trim()) {
      setLookupError('Please enter both phone number and booking reference.');
      return;
    }
    setLooking(true);
    try {
      const res = await fetch(`/api/bookings/lookup?phone=${encodeURIComponent(phone.trim())}&ref=${encodeURIComponent(ref.trim().toUpperCase())}`);
      const data = await res.json();
      if (!res.ok) { setLookupError(data.error || 'Booking not found.'); return; }
      const b = data.booking;
      setLookupResult({ ...b, slots: Array.isArray(b.slots) ? b.slots : JSON.parse(b.slots) });
    } catch {
      setLookupError('Network error. Please try again.');
    } finally {
      setLooking(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.9)] backdrop-blur-md border-b border-border py-4 px-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-extrabold flex items-center gap-2"><ImProfile /><span className='text-gray-300'>Track Your Booking</span></h1>
        <Link
          href="/login?redirect=/dashboard"
          className="text-xs font-bold text-accent hover:underline py-1.5 px-3 rounded-lg border border-accent/30 bg-accent/10"
        >
          Sign In →
        </Link>
      </header>
      <main className="pb-25 px-4 pt-6 max-w-md mx-auto flex flex-col items-center animate-fade-in w-full">

        {/* Primary Card: Guest Booking Lookup */}
        <div className="w-full bg-elevated border border-border rounded-2xl p-5 mb-6 shadow-lg">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xl">📋</span>
            <h2 className="font-display font-bold text-white text-lg">Track Your Booking</h2>
          </div>
          <p className="text-[12px] text-text-secondary mb-4 leading-relaxed">
            Enter your phone number and booking reference to view, track, or share your booking details.
          </p>
          <form onSubmit={handleLookup} className="flex flex-col gap-3">
            <input
              type="tel"
              placeholder="Phone number used while booking"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-card border border-border rounded-xl px-4 py-3 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
            />
            <input
              type="text"
              placeholder="Booking reference (e.g. TRF-AB12CD34)"
              value={ref}
              onChange={(e) => setRef(e.target.value.toUpperCase())}
              className="w-full bg-card border border-border rounded-xl px-4 py-3 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors font-mono"
            />
            {lookupError && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">⚠️ {lookupError}</p>
            )}
            <button
              type="submit"
              disabled={looking}
              className="w-full py-3 bg-accent hover:bg-[#FF7A7F] text-white font-display font-bold text-sm rounded-xl transition-all shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-60 cursor-pointer"
            >
              {looking ? 'Searching…' : '🔍 Find Booking'}
            </button>
          </form>

          {/* Lookup Result */}
          {lookupResult && (
            <div className="mt-5 bg-card border border-border-accent rounded-xl p-4 animate-fade-in">
              <div className="flex items-center justify-between mb-3">
                <span className="font-display font-extrabold text-accent">{lookupResult.bookingRef}</span>
                <StatusBadge status={lookupResult.status} />
              </div>
              <div className="space-y-1.5 text-[13px]">
                <p className="text-text-primary font-semibold">🏟️ {lookupResult.turf?.name ?? 'Sports Turf'}</p>
                <p className="text-text-secondary">📍 {lookupResult.turf?.location ?? '—'}</p>
                <p className="text-text-secondary">📅 {lookupResult.date}</p>
                <p className="text-text-secondary">
                  ⏰ {lookupResult.slots.map(formatHourRange).join(', ')}
                </p>
                <p className="text-text-secondary">👤 {lookupResult.userName}</p>
                <p className="font-display font-extrabold text-white text-sm mt-2">
                  ₹{lookupResult.totalAmount.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="mt-3 pt-3 border-t border-border flex flex-col gap-2">
                <div className="flex gap-2">
                  <Link
                    href={`/turfs/${lookupResult.turf?.slug || (lookupResult.turf?.name ? slugify(lookupResult.turf.name) : lookupResult.turfId)}`}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-accent text-white font-bold text-xs hover:bg-[#FF7A7F] transition-all no-underline shadow-[0_2px_12px_rgba(255,90,95,0.3)]"
                  >
                    <span>🏟️</span> Open Arena Page
                  </Link>
                  <button
                    type="button"
                    onClick={handleShareLookup}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-elevated border border-border text-text-primary hover:border-accent hover:text-accent font-semibold text-xs transition-all cursor-pointer"
                  >
                    <span>{copyToast ? '✅ Copied!' : '📤 Share Details'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-text-secondary text-center">
                  Want full booking history?{' '}
                  <Link href="/register" className="text-accent underline underline-offset-2">Create a free account</Link>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3 w-full mb-6">
          <div className="flex-1 h-px bg-border" />
          <span className="text-[11px] text-text-secondary uppercase tracking-widest">or sign in to your account</span>
          <div className="flex-1 h-px bg-border" />
        </div>

        {/* Sign-in / Register Card */}
        <div className="w-full bg-elevated/60 border border-border rounded-2xl p-5 text-center">
          <div className="w-12 h-12 rounded-full bg-accent/10 border border-accent/30 text-accent text-2xl flex items-center justify-center mb-3 mx-auto">
            👤
          </div>
          <h3 className="font-display text-lg font-bold text-white mb-1">Looking for Your Dashboard?</h3>
          <p className="text-xs text-text-secondary mb-4 leading-relaxed">
            Sign in to view your complete booking history, profile details, and account stats.
          </p>
          <div className="flex flex-col gap-2.5 w-full">
            <Link
              href="/login?redirect=/dashboard"
              className="w-full py-3 bg-accent hover:bg-[#FF7A7F] text-white font-display font-bold text-sm rounded-xl transition-all shadow-[0_4px_20px_var(--color-accent-glow)] flex items-center justify-center"
            >
              Sign In →
            </Link>
            <Link
              href="/register?redirect=/dashboard"
              className="w-full py-2.5 bg-elevated border border-border text-white font-semibold text-sm rounded-xl hover:border-accent flex items-center justify-center"
            >
              Create Account
            </Link>
          </div>
        </div>
      </main>
      <Navbar />
    </>
  );
}

// Main Dashboard

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [bookings, setBookings] = useState<BookingFromDB[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'bookings' | 'profile'>('overview');

  // Cancellation modal state
  const [cancelTarget, setCancelTarget] = useState<BookingFromDB | null>(null);

  // Profile edit
  const [profileName, setProfileName] = useState('');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => { if (user?.name) setProfileName(user.name); }, [user]);

  const fetchBookings = useCallback(async (phone: string) => {
    setLoadingBookings(true);
    setError('');
    try {
      const res = await fetch(`/api/bookings?phone=${phone}`);
      const data = await res.json();
      setBookings(data.bookings ?? []);
    } catch {
      setError('Failed to load bookings. Please try again.');
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => { if (user?.phone) fetchBookings(user.phone); }, [user, fetchBookings]);

  if (!user) return <UnauthenticatedView />;

  const confirmed = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const completed = bookings.filter((b) => b.status === 'COMPLETED').length;
  const totalSpent = bookings.filter((b) => b.status !== 'CANCELLED').reduce((s, b) => s + b.totalAmount, 0);
  const totalHours = bookings.filter((b) => b.status !== 'CANCELLED').reduce((s, b) => s + b.slots.length, 0);
  const initials = user.name ? user.name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2) : 'U';
  const pwStrength = getPasswordStrength(newPw);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (newPw && newPw !== confirmPw) { setProfileMsg({ type: 'err', text: 'Passwords do not match' }); return; }
    if (newPw && newPw.length < 8) { setProfileMsg({ type: 'err', text: 'Password must be at least 8 characters' }); return; }
    setProfileLoading(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profileName,
          currentPassword: currentPw || undefined,
          newPassword: newPw || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setProfileMsg({ type: 'err', text: data.error || 'Update failed' }); }
      else { setProfileMsg({ type: 'ok', text: 'Profile updated!' }); setCurrentPw(''); setNewPw(''); setConfirmPw(''); }
    } catch { setProfileMsg({ type: 'err', text: 'Network error. Try again.' }); }
    finally { setProfileLoading(false); }
  };

  const TABS: [string, string][] = [
    ['overview', '📊 Overview'],
    ['bookings', `📋 Bookings${bookings.length > 0 ? ` (${bookings.length})` : ''}`],
    ['profile', '✏️ Profile'],
  ];

  return (
    <>
      {/* Cancellation Modal */}
      {cancelTarget && (
        <CancelBookingModal
          booking={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onCancelled={(id) => {
            setBookings((prev) =>
              prev.map((b) => (b.id === id ? { ...b, status: 'CANCELLED' } : b))
            );
          }}
        />
      )}
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.92)] backdrop-blur-md border-b border-border py-3.5 px-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-extrabold flex items-center gap-2"><ImProfile /><span className='text-gray-300'>Dashboard</span></h1>
        <button onClick={logout}
          className="px-3 py-1.5 rounded-full text-xs font-semibold border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-all cursor-pointer">
          Logout 🚪
        </button>
      </header>

      <main className="pb-25 px-4 pt-5 max-w-2xl mx-auto">

        {/* Profile Card */}
        <div className="bg-card border border-border rounded-2xl p-5 mb-5 relative overflow-hidden">
          <div className="absolute -top-6 -right-6 w-24 h-24 bg-accent/10 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-accent/20 border-2 border-accent/40 text-accent font-display font-black text-xl flex items-center justify-center shadow-[0_0_16px_var(--color-accent-glow)] shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-white text-lg leading-tight truncate">{user.name}</h2>
              <div className="flex flex-col gap-0.5 mt-1">
                {user.email && <span className="text-[11px] text-text-secondary truncate">✉️ {user.email}</span>}
                <span className="text-[11px] text-text-secondary font-mono">📞 +91 {user.phone}</span>
              </div>
            </div>
            <span className="ml-auto text-accent text-[10px] font-bold bg-accent/10 px-2.5 py-1 rounded-full border border-accent/30 shrink-0">✓ Active</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex rounded-xl overflow-hidden border border-border mb-5">
          {TABS.map(([tab, label]) => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab as any)}
              className={`flex-1 py-2.5 text-xs font-bold transition-colors ${activeTab === tab ? 'bg-accent text-white' : 'bg-elevated text-text-secondary hover:text-white'
                }`}>
              {label}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-4 animate-fade-in">
            <div className="grid grid-cols-2 gap-3">
              <StatCard icon="📋" label="Total Bookings" value={bookings.length} />
              <StatCard icon="✅" label="Active" value={confirmed} sub="confirmed slots" />
              <StatCard icon="⏱️" label="Hours Played" value={`${totalHours}h`} sub="on the turf" />
              <StatCard icon="💰" label="Total Spent" value={`₹${totalSpent.toLocaleString('en-IN')}`} />
            </div>
            <div className="bg-card border border-border rounded-2xl p-4">
              <h3 className="font-display font-bold text-sm text-white mb-3">Account Details</h3>
              <div className="space-y-2.5">
                {[
                  { label: 'Full Name', value: user.name, icon: '👤' },
                  { label: 'Email', value: user.email || 'Not set', icon: '✉️' },
                  { label: 'Phone', value: `+91 ${user.phone}`, icon: '📞' },
                  { label: 'Member Since', value: 'Active Player', icon: '🏆' },
                ].map(({ label, value, icon }) => (
                  <div key={label} className="flex items-center gap-3 py-2 border-b border-border/40 last:border-0">
                    <span className="text-base w-6 text-center shrink-0">{icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] text-text-secondary uppercase tracking-wider font-semibold">{label}</p>
                      <p className="text-sm text-white font-medium truncate">{value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {bookings.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display font-bold text-sm text-white">Recent Booking</h3>
                  <button onClick={() => setActiveTab('bookings')} className="text-accent text-xs font-bold hover:underline cursor-pointer">View All →</button>
                </div>
                <BookingCard b={bookings[0]} onCancel={bookings[0].status === 'CONFIRMED' ? setCancelTarget : undefined} />
              </div>
            )}
            {bookings.length === 0 && !loadingBookings && (
              <div className="bg-card border border-border rounded-2xl p-6 text-center">
                <div className="text-4xl mb-2">🏟️</div>
                <p className="font-display font-bold text-white mb-1">No bookings yet</p>
                <p className="text-xs text-text-secondary mb-4">Explore available turfs and book your first slot!</p>
                <Link href="/"
                  className="inline-flex items-center gap-2 bg-accent text-white font-display font-bold text-sm py-2.5 px-5 rounded-full transition-all hover:bg-[#FF7A7F] shadow-[0_4px_16px_var(--color-accent-glow)]">
                  ⚽ Explore Turfs
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Bookings Tab  */}
        {activeTab === 'bookings' && (
          <div className="animate-fade-in">
            {error && <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs">⚠️ {error}</div>}
            {loadingBookings ? (
              <div className="py-16 text-center text-text-muted animate-pulse text-sm">Fetching your bookings...</div>
            ) : bookings.length === 0 ? (
              <div className="flex flex-col items-center text-center gap-3 py-12">
                <div className="text-[56px]">📋</div>
                <div className="font-display text-xl font-bold">No Bookings Yet</div>
                <p className="text-xs text-text-secondary max-w-70">You haven&apos;t booked any sports grounds yet. Explore turfs and book your slot!</p>
                <Link href="/"
                  className="no-underline flex items-center gap-2 bg-accent text-white font-display font-bold text-sm py-3 px-6 rounded-full mt-2 transition-all hover:bg-[#FF7A7F] shadow-[0_4px_16px_var(--color-accent-glow)]">
                  🏟️ Explore Turfs
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-text-secondary font-medium">
                  <span>{bookings.length} booking{bookings.length > 1 ? 's' : ''} • {completed} completed</span>
                  <button onClick={() => fetchBookings(user.phone)} className="text-accent hover:underline cursor-pointer">🔄 Refresh</button>
                </div>
                {bookings.map((b) => <BookingCard key={b.id} b={b} onCancel={b.status === 'CONFIRMED' ? setCancelTarget : undefined} />)}
              </div>
            )}
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="animate-fade-in space-y-4">
            {profileMsg && (
              <div className={`p-3.5 rounded-xl text-xs sm:text-sm border flex items-center gap-2.5 ${profileMsg.type === 'ok'
                ? 'bg-accent/10 border-accent/30 text-accent'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}>
                <span>{profileMsg.type === 'ok' ? '✓' : '⚠️'}</span>
                <span>{profileMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleProfileSave} className="bg-card border border-border rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
              <h3 className="font-display font-bold text-sm sm:text-base text-white">Edit Profile</h3>

              <div>
                <label className="block text-[10px] uppercase tracking-wider text-text-secondary mb-1.5 font-semibold">
                  Full Name <span className="text-accent">*</span>
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  required
                  className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors"
                />
              </div>

              <div className="border-t border-border/40 pt-4 space-y-3.5">
                <p className="text-[10px] uppercase tracking-wider text-text-secondary font-semibold">
                  Change Password <span className="text-text-secondary normal-case font-normal">(optional)</span>
                </p>
                {user?.email && (
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-text-secondary mb-1.5">
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrentPw ? 'text' : 'password'}
                        value={currentPw}
                        onChange={(e) => setCurrentPw(e.target.value)}
                        placeholder="Enter current password"
                        className="w-full bg-elevated border border-border rounded-xl px-4 py-3 pr-11 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-secondary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((p) => !p)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-white cursor-pointer"
                      >
                        {showCurrentPw ? '🙈' : '👁️'}
                      </button>
                    </div>
                  </div>
                )}
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-text-secondary mb-1.5">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      placeholder="Min 8 characters"
                      className="w-full bg-elevated border border-border rounded-xl px-4 py-3 pr-11 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-secondary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((p) => !p)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-white cursor-pointer"
                    >
                      {showNewPw ? '🙈' : '👁️'}
                    </button>
                  </div>
                  {newPw.length > 0 && (
                    <div className="mt-2">
                      <div className="flex gap-1 mb-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div
                            key={n}
                            className="h-1 flex-1 rounded-full transition-all duration-300"
                            style={{
                              backgroundColor: n <= pwStrength.score ? pwStrength.color : 'rgba(255,255,255,0.08)',
                            }}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] font-semibold" style={{ color: pwStrength.color }}>
                        Strength: {pwStrength.label}
                      </p>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-text-secondary mb-1.5">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPw ? 'text' : 'password'}
                      value={confirmPw}
                      onChange={(e) => setConfirmPw(e.target.value)}
                      placeholder="Re-enter new password"
                      className={`w-full bg-elevated border rounded-xl px-4 py-3 pr-11 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted ${confirmPw && confirmPw !== newPw ? 'border-red-500' : 'border-border'
                        }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((p) => !p)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-white cursor-pointer"
                    >
                      {showConfirmPw ? '🙈' : '👁️'}
                    </button>
                  </div>
                  {confirmPw && confirmPw !== newPw && (
                    <p className="text-[11px] text-red-400 mt-1">Passwords do not match</p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={profileLoading || !profileName.trim()}
                className="w-full py-3 bg-accent hover:bg-[#FF7A7F] text-white font-display font-bold text-sm rounded-xl transition-all shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50 cursor-pointer"
              >
                {profileLoading ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </form>

            {/* Read-Only Account Info Card */}
            <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-md">
              <h4 className="text-[10px] uppercase tracking-wider text-text-secondary font-semibold mb-3">
                Account Information (Read-only)
              </h4>
              <div className="space-y-2 text-xs">
                {[
                  { label: 'Mobile Number', value: `+91 ${user.phone}`, icon: '📞' },
                  { label: 'Email Address', value: user.email || 'Not configured', icon: '✉️' },
                  { label: 'Account Role', value: user.role || 'USER', icon: '⚽' },
                  { label: 'Account Status', value: 'Active Player', icon: '🛡️' },
                ].map(({ label, value, icon }) => (
                  <div key={label} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                    <div className="flex items-center gap-2">
                      <span>{icon}</span>
                      <span className="text-text-secondary">{label}</span>
                    </div>
                    <span className="text-white font-medium">{value}</span>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-text-secondary mt-2.5">
                To update your registered phone number, please contact platform support.
              </p>
            </div>
          </div>
        )}
      </main>

      <Navbar />
    </>
  );
}
