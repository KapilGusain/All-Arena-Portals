'use client';

import { useSearchParams } from 'next/navigation';
import { useState, Suspense } from 'react';
import Link from 'next/link';
import Navbar from '@/components/ui/Navbar';
import { formatCurrency, formatDate, formatHour } from '@/lib/utils';

function ConfirmContent() {
  const params = useSearchParams();
  const [copyToast, setCopyToast] = useState(false);

  const bookingId = params.get('id') ?? 'TRF-XXXXXXXX';
  const turfName = params.get('turf') ?? 'Your Turf';
  const date = params.get('date') ?? '';
  const slotsStr = params.get('slots') ?? '';
  const amount = Number(params.get('amount') ?? 0);
  const name = params.get('name') ?? '';
  const location = params.get('location') ?? '';
  const mapUrl = params.get('mapUrl') ?? '';
  const locationLink = mapUrl || (location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${turfName} ${location}`)}` : '');
  const paid = Number(params.get('paid') ?? 0);        // booking fee paid via Razorpay
  const paymentId = params.get('paymentId') ?? '';      // Razorpay payment ID
  const courtNumber = Number(params.get('court') ?? params.get('courtNumber') ?? '0');
  const courtCount = Number(params.get('courtCount') ?? '1');
  const showCourt = courtNumber > 0 && courtCount > 1;

  const dueAtVenue = paid > 0 ? amount - paid : 0;
  const wasOnlinePayment = paid > 0;

  const slots = slotsStr
    ? slotsStr.split(',').map(Number).sort((a, b) => a - b)
    : [];

  const timeDisplay = slots.length === 1
    ? `${formatHour(slots[0])} – ${formatHour(slots[0] + 1)}`
    : slots.length > 1
      ? `${formatHour(slots[0])} – ${formatHour(slots[slots.length - 1] + 1)} (${slots.length} hrs)`
      : '—';

  const formattedShareMessage = [
    `⚽ *Booking Confirmed!*`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `🏟️ *Venue:* ${turfName}`,
    showCourt ? `🏸 *Court:* Court ${courtNumber}` : '',
    location ? (locationLink ? `📍 *Location:* ${location}\n🗺️ *Location Link:* ${locationLink}` : `📍 *Location:* ${location}`) : '',
    `📅 *Date:* ${date ? formatDate(date) : '—'}`,
    `⏰ *Time Slot:* ${timeDisplay}`,
    name ? `👤 *Booked By:* ${name}` : '',
    `🎫 *Booking ID:* ${bookingId}`,
    wasOnlinePayment ? `✅ *Advance Paid:* ${formatCurrency(paid)} (via Razorpay)` : '',
    wasOnlinePayment && dueAtVenue > 0
      ? `💰 *Due at Venue:* ${formatCurrency(dueAtVenue)} (Pay to turf owner)`
      : `💰 *Total Amount:* ${formatCurrency(amount)}`,
    paymentId ? `💳 *Payment Ref:* ${paymentId}` : '',
    `⚡ *Status:* Confirmed & Locked`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `Show this booking reference upon arrival at the venue.`,
    `Book your games on AllArena! 🚀`,
  ].filter(Boolean).join('\n');

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Booking Confirmed: ${turfName} (${bookingId})`,
          text: formattedShareMessage,
        });
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          await navigator.clipboard.writeText(formattedShareMessage);
          setCopyToast(true);
          setTimeout(() => setCopyToast(false), 3500);
        }
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(formattedShareMessage);
      setCopyToast(true);
      setTimeout(() => setCopyToast(false), 3500);
    }
  };

  return (
    <main className="flex flex-col min-h-dvh pt-6 px-4 pb-25 max-w-md mx-auto">
      {/* Toast Notice */}
      {copyToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-accent text-white font-extrabold text-xs py-2.5 px-4 rounded-full shadow-2xl border border-white/20 animate-fade-in flex items-center gap-2">
          <span>📋 Full booking details copied to clipboard!</span>
        </div>
      )}
      {/* ── Success Icon ── */}
      <div className="mt-8 mb-7 text-center">
        <div
          className="w-20 h-20 rounded-full bg-accent-subtle border-2 border-accent flex items-center justify-center text-[36px] mx-auto shadow-[0_0_40px_var(--color-accent-glow)] animate-scale-in"
          aria-hidden="true"
        >
          ✅
        </div>
        <h1 className="font-display text-[26px] font-black mt-5 mb-2 animate-fade-in-up [animation-delay:100ms]">
          Booking{' '}
          <span className="bg-linear-to-br from-accent to-[#FFB86B] bg-clip-text text-transparent">
            Confirmed!
          </span>
        </h1>
        <p className="text-sm text-text-secondary max-w-70 mx-auto animate-fade-in-up [animation-delay:200ms]">
          {wasOnlinePayment
            ? 'Payment received. Your slot is locked. Show this screen at the venue.'
            : 'Your slot is booked and confirmed instantly. Show this screen at the venue.'}
        </p>
      </div>

      {/* ── Booking ID Card ── */}
      <div className="bg-surface border border-border-accent rounded-xl p-5 mb-4 relative overflow-hidden animate-fade-in-up [animation-delay:200ms]">
        {/* Glow */}
        <div
          aria-hidden="true"
          className="absolute -top-7.5 -right-7.5 w-25 h-25 bg-[radial-gradient(circle,rgba(255,90,95,0.15)_0%,transparent_70%)] pointer-events-none"
        />

        <div className="text-center mb-4">
          <div className="text-[11px] text-text-secondary uppercase tracking-widest mb-1.5">
            Booking Reference
          </div>
          <div className="font-display text-[28px] font-black tracking-[0.08em] text-accent">
            {bookingId}
          </div>
        </div>

        <div className="h-px bg-[repeating-linear-gradient(to_right,var(--color-border)_0,var(--color-border)_8px,transparent_8px,transparent_16px)] my-4" />

        {[
          { icon: '🏟️', label: 'Venue', value: turfName },
          { icon: '📍', label: 'Location', value: location },
          { icon: '📅', label: 'Date', value: date ? formatDate(date) : '—' },
          { icon: '⏰', label: 'Time', value: timeDisplay },
          { icon: '👤', label: 'Name', value: name },
        ].map(({ icon, label, value }) => (
          <div key={label} className="flex justify-between items-start pb-3 gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-sm">{icon}</span>
              <span className="text-[13px] text-text-secondary">{label}</span>
            </div>
            <span className="text-[13px] font-semibold text-right text-text-primary">{value}</span>
          </div>
        ))}

        {/* Status Badge */}
        <div className="flex items-center justify-center gap-2 bg-accent-subtle border border-border-accent rounded-full py-2 px-4 mt-1">
          <span className="text-sm">⚡</span>
          <span className="text-[13px] font-semibold text-accent">Instant Auto-Confirmed</span>
        </div>
      </div>

      {/* ── Payment Breakdown Card ── */}
      {wasOnlinePayment ? (
        <div className="bg-surface border border-border rounded-xl p-5 mb-4 animate-fade-in-up [animation-delay:250ms]">
          <div className="text-[11px] font-bold text-text-secondary uppercase tracking-wider mb-3">
            💳 Payment Summary
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm font-semibold text-text-primary">Paid Online ✅</div>
                <div className="text-[11px] text-text-secondary font-mono">{paymentId ? `ID: ${paymentId.slice(0, 18)}…` : 'via Razorpay'}</div>
              </div>
              <span className="text-accent font-display font-black text-lg">{formatCurrency(paid)}</span>
            </div>

            <div className="h-px bg-border" />

            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm font-semibold text-text-primary">Due at Venue 🏟️</div>
                <div className="text-[11px] text-text-secondary">Pay directly to turf owner on arrival</div>
              </div>
              <span className="font-display font-bold text-lg text-text-primary">{formatCurrency(dueAtVenue)}</span>
            </div>

            <div className="h-px bg-border" />

            <div className="flex justify-between items-center bg-elevated rounded-xl px-3 py-2.5">
              <span className="text-sm text-text-secondary font-medium">Total</span>
              <span className="font-display font-black text-lg text-text-primary">{formatCurrency(amount)}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl p-5 mb-4 animate-fade-in-up [animation-delay:250ms]">
          <div className="text-[11px] font-bold text-text-secondary uppercase tracking-wider mb-3">
            🏟️ Venue Payment
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm font-semibold text-text-primary">Pay Directly at Venue</div>
                <div className="text-[11px] text-text-secondary">Cash / UPI directly to turf owner upon arrival</div>
              </div>
              <span className="text-accent font-display font-black text-lg">{formatCurrency(amount)}</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Info note ── */}
      <div className="flex items-start gap-2.5 bg-accent-subtle border border-border-accent rounded-md py-3.5 px-4 mb-6 animate-fade-in-up [animation-delay:300ms]">
        <span className="text-[18px] shrink-0">💡</span>
        <p className="text-[13px] text-text-secondary leading-[1.6]">
          {wasOnlinePayment ? (
            <>
              Your booking is <strong className="text-accent">confirmed</strong> with ref{' '}
              <strong className="text-accent">{bookingId}</strong>. The owner has been notified.{' '}
              Remember to pay <strong className="text-accent">{formatCurrency(dueAtVenue)}</strong> at the venue on arrival.
            </>
          ) : (
            <>
              Your booking is <strong className="text-accent">Auto-Confirmed in Real-Time</strong> with Reference{' '}
              <strong className="text-accent">{bookingId}</strong>. The owner has been notified automatically!
            </>
          )}
        </p>
      </div>

      {/* ── Actions ── */}
      <div className="flex flex-col gap-2.5 animate-fade-in-up [animation-delay:400ms]">
        <Link
          href="/bookings"
          className="no-underline flex items-center justify-center gap-2 bg-accent text-white font-display font-bold text-[15px] py-3.5 px-6 rounded-full border-none cursor-pointer transition-all duration-200 ease-in-out shadow-[0_4px_20px_var(--color-accent-glow)] min-h-13 hover:bg-[#FF7A7F] hover:shadow-[0_6px_28px_rgba(255,90,95,0.45)] hover:-translate-y-px"
        >
          📋 View My Bookings
        </Link>
        <Link
          href="/"
          className="no-underline flex items-center justify-center gap-2 bg-elevated text-text-primary font-display font-bold text-[15px] py-3 px-6 rounded-full border border-border cursor-pointer transition-all duration-200 hover:border-accent"
        >
          🏟️ Explore More Turfs
        </Link>
        <button
          className="flex items-center justify-center gap-2 bg-transparent text-text-primary font-display font-semibold text-sm py-3 px-5 rounded-full border border-border cursor-pointer transition-all duration-200 min-h-12 hover:border-accent hover:text-accent"
          onClick={handleShare}
          id="share-booking-btn"
        >
          <span>{copyToast ? '✅ Details Copied to Clipboard!' : '📤 Share Full Booking Details'}</span>
        </button>
      </div>
    </main>
  );
}

export default function BookingConfirmPage() {
  return (
    <>
      <Suspense
        fallback={
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3 text-text-muted min-h-dvh">
            <span className="text-[48px] leading-none">⌛</span>
            <div>Loading…</div>
          </div>
        }
      >
        <ConfirmContent />
      </Suspense>
      <Navbar />
    </>
  );
}
