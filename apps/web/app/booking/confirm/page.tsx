'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import Link from 'next/link';
import Navbar from '@/components/ui/Navbar';
import { formatCurrency, formatDate, formatHour } from '@/lib/utils';

function ConfirmContent() {
  const params = useSearchParams();

  const bookingId = params.get('id') ?? 'TRF-XXXXXXXX';
  const turfName = params.get('turf') ?? 'Your Turf';
  const date = params.get('date') ?? '';
  const slotsStr = params.get('slots') ?? '';
  const amount = Number(params.get('amount') ?? 0);
  const name = params.get('name') ?? '';
  const location = params.get('location') ?? '';

  const slots = slotsStr
    ? slotsStr.split(',').map(Number).sort((a, b) => a - b)
    : [];

  const timeDisplay =
    slots.length === 1
      ? `${formatHour(slots[0])} – ${formatHour(slots[0] + 1)}`
      : slots.length > 1
      ? `${formatHour(slots[0])} – ${formatHour(slots[slots.length - 1] + 1)} (${slots.length} hrs)`
      : '—';

  return (
    <main className="flex flex-col min-h-dvh pt-6 px-4 pb-25">
      {/* ── Success Icon ── */}
      <div className="mt-10 mb-7 text-center">
        <div className="w-20 h-20 rounded-full bg-accent-subtle border-2 border-accent flex items-center justify-center text-[36px] mx-auto shadow-[0_0_40px_var(--color-accent-glow)] animate-[pulse-glow_2s_infinite] animate-scale-in" aria-hidden="true">
          ✅
        </div>
        <h1 className="font-display text-[26px] font-black mt-5 mb-2 animate-fade-in-up [animation-delay:100ms]">
          Booking{' '}
          <span className="bg-linear-to-br from-accent to-[#00BFA5] bg-clip-text text-transparent">Confirmed!</span>
        </h1>
        <p className="text-sm text-text-muted max-w-70 mx-auto animate-fade-in-up [animation-delay:200ms]">
          Your slot is booked and confirmed instantly. Show this screen at the venue.
        </p>
      </div>

      {/* ── Booking ID Card ── */}
      <div className="bg-surface border border-border-accent rounded-xl p-5 mb-5 relative overflow-hidden animate-fade-in-up [animation-delay:200ms]">
        {/* Glow */}
        <div
          aria-hidden="true"
          className="absolute -top-7.5 -right-7.5 w-25 h-25 bg-[radial-gradient(circle,rgba(0,230,118,0.15)_0%,transparent_70%)] pointer-events-none"
        />

        <div className="text-center mb-4">
          <div className="text-[11px] text-text-muted uppercase tracking-widest mb-1.5">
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
          { icon: '💰', label: 'Amount', value: formatCurrency(amount) },
        ].map(({ icon, label, value }) => (
          <div key={label} className="flex justify-between items-start pb-3 gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-sm">{icon}</span>
              <span className="text-[13px] text-text-muted">{label}</span>
            </div>
            <span
              className={`text-[13px] font-semibold text-right ${
                label === 'Amount' ? 'text-accent' : 'text-text-primary'
              }`}
            >
              {value}
            </span>
          </div>
        ))}

        {/* Status Badge */}
        <div className="flex items-center justify-center gap-2 bg-accent-subtle border border-border-accent rounded-full py-2 px-4 mt-1">
          <span className="text-sm">⚡</span>
          <span className="text-[13px] font-semibold text-accent">
            Instant Auto-Confirmed
          </span>
        </div>
      </div>

      {/* ── Info note ── */}
      <div className="flex items-start gap-2.5 bg-accent-subtle border border-border-accent rounded-md py-3.5 px-4 mb-6 animate-fade-in-up [animation-delay:300ms]">
        <span className="text-[18px] shrink-0">💡</span>
        <p className="text-[13px] text-text-secondary leading-[1.6]">
          Your booking is <strong className="text-accent">Auto-Confirmed in Real-Time</strong> with Reference <strong className="text-accent">{bookingId}</strong>. The owner has been notified automatically!
          {' '}Booked as guest? Save your reference — you can look it up anytime on the <strong className="text-accent">Dashboard</strong>.
        </p>
      </div>

      {/* ── Actions ── */}
      <div className="flex flex-col gap-2.5 animate-fade-in-up [animation-delay:400ms]">
        <Link href="/bookings" className="no-underline flex items-center justify-center gap-2 bg-accent text-black font-display font-bold text-[15px] py-3.5 px-6 rounded-full border-none cursor-pointer transition-all duration-200 ease-in-out shadow-[0_4px_20px_var(--color-accent-glow)] min-h-13 hover:bg-[#1aff88] hover:shadow-[0_6px_28px_rgba(0,230,118,0.45)] hover:-translate-y-px">
          📋 View My Bookings
        </Link>
        <Link href="/" className="no-underline flex items-center justify-center gap-2 bg-elevated text-text-primary font-display font-bold text-[15px] py-3 px-6 rounded-full border border-border cursor-pointer transition-all duration-200 hover:border-accent">
          🏟️ Explore More Turfs
        </Link>
        <button
          className="flex items-center justify-center gap-1.5 bg-transparent text-text-secondary font-body font-medium text-sm py-2.5 px-4 rounded-full border border-border cursor-pointer transition-all duration-200 min-h-11 hover:border-accent hover:text-accent"
          onClick={() => {
            if (navigator.share) {
              navigator.share({
                title: 'AllArena Turf Booking',
                text: `I booked ${turfName} on ${date}! Ref: ${bookingId}`,
              });
            } else {
              navigator.clipboard.writeText(bookingId);
              alert('Booking ID copied!');
            }
          }}
          id="share-booking-btn"
        >
          📤 Share / Copy Booking ID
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
            <div>Loading...</div>
          </div>
        }
      >
        <ConfirmContent />
      </Suspense>
      <Navbar />
    </>
  );
}
