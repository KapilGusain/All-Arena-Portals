'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatCurrency, formatDate, formatHour, slugify } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';

export interface BookingTurfData {
  id: string;
  slug?: string | null;
  name: string;
  location: string;
  pricePerHour: number;
  mapUrl?: string | null;
}

interface BookingModalProps {
  turf: BookingTurfData;
  selectedDate: string;
  selectedSlots: number[];
  courtNumber?: number;
  courtCount?: number;
  onClose: () => void;
}

// Booking advance fee (used when Razorpay is enabled)
const BOOKING_FEE = 100;

export default function BookingModal({
  turf,
  selectedDate,
  selectedSlots,
  courtNumber = 1,
  courtCount = 1,
  onClose,
}: BookingModalProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalAmount = turf.pricePerHour * selectedSlots.length;
  const dueAtVenue = totalAmount - BOOKING_FEE;

  const sortedSlots = [...selectedSlots].sort((a, b) => a - b);
  const timeDisplay =
    sortedSlots.length === 1
      ? `${formatHour(sortedSlots[0])} – ${formatHour(sortedSlots[0] + 1)}`
      : `${formatHour(sortedSlots[0])} – ${formatHour(sortedSlots[sortedSlots.length - 1] + 1)} (${sortedSlots.length} hrs)`;

  const turfSlug = turf.slug || slugify(turf.name) || turf.id;
  const returnParams = new URLSearchParams({
    tab: 'book',
    date: selectedDate,
    slots: sortedSlots.join(','),
    court: String(courtNumber),
    book: '1',
  });
  const returnUrl = `/turfs/${turfSlug}?${returnParams.toString()}`;

  /*
  // ── To re-enable Razorpay Payment Portal in the future: ─────────────────
  // 1. Uncomment this function:
  function handleProceedToPayment() {
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(returnUrl)}`);
      return;
    }
    const params = new URLSearchParams({
      turfId: turf.id,
      turf: turf.name,
      slug: turfSlug,
      date: selectedDate,
      slots: sortedSlots.join(','),
      location: turf.location,
      pricePerHour: String(turf.pricePerHour),
    });
    router.push(`/payment?${params.toString()}`);
  }
  // 2. Also re-enable the verification block in apps/web/app/api/bookings/route.ts
  */

  async function handleConfirmBooking() {
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(returnUrl)}`);
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turfId: turf.id,
          date: selectedDate,
          courtNumber,
          slots: sortedSlots,
          userName: user.name,
          userPhone: user.phone,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to confirm booking');
      }

      const params = new URLSearchParams({
        id: data.booking?.bookingRef || 'TRF-CONFIRMED',
        turf: turf.name,
        slug: turfSlug,
        date: selectedDate,
        court: String(courtNumber),
        courtCount: String(courtCount),
        slots: sortedSlots.join(','),
        amount: String(totalAmount),
        name: user.name,
        location: turf.location,
        mapUrl: turf.mapUrl || '',
      });

      router.push(`/booking/confirm?${params.toString()}`);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm z-100 animate-fade-in"
        onClick={onClose}
        role="button"
        aria-label="Close booking"
        tabIndex={0}
      />

      {/* Bottom Sheet */}
      <div
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-107.5 md:max-w-125 bg-surface rounded-t-3xl md:rounded-3xl border-t md:border border-border z-101 animate-slide-up max-h-[90dvh] overflow-y-auto md:bottom-6 md:shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
        role="dialog"
        aria-modal="true"
        aria-label="Booking summary"
      >
        <div className="w-10 h-1 bg-border rounded-full mx-auto mt-3" aria-hidden="true" />

        <div className="px-5 pt-5 pb-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-[20px] font-extrabold mb-0.5">Booking Summary</h2>
              <div className="text-[13px] text-text-secondary">
                {turf.name}
                {courtCount > 1 ? ` · Court ${String(courtNumber).padStart(2, '0')}` : ''}
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 flex items-center justify-center bg-elevated border border-border rounded-full cursor-pointer text-gray-400 hover:bg-gray-900"
            >
              ✕
            </button>
          </div>

          {/* Auth Banner if not logged in */}
          {!user ? (
            <div className="bg-accent/10 border border-accent/30 rounded-xl p-3.5 mb-4 text-xs">
              <div className="font-bold text-accent mb-1 flex items-center gap-1.5">
                <span>🔒</span> Sign in to Complete Booking
              </div>
              <p className="text-text-secondary mb-2">
                You need an account to pay and confirm your slot.
              </p>
              <div className="flex gap-2">
                <a
                  href={`/login?redirect=${encodeURIComponent(returnUrl)}`}
                  className="px-3 py-1 bg-elevated border border-border rounded-lg text-white font-semibold hover:border-accent"
                >
                  Sign In →
                </a>
                <a
                  href={`/register?redirect=${encodeURIComponent(returnUrl)}`}
                  className="px-3 py-1 bg-accent/20 border border-accent/40 text-accent rounded-lg font-bold hover:bg-accent hover:text-white"
                >
                  Register →
                </a>
              </div>
            </div>
          ) : (
            <div className="bg-elevated border border-border/70 rounded-xl p-3 mb-4 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-accent/20 text-accent font-bold flex items-center justify-center">
                  {user.name ? user.name[0].toUpperCase() : 'U'}
                </div>
                <div>
                  <span className="font-bold text-white">{user.name}</span>
                  <span className="text-text-secondary ml-1 font-mono">({user.phone})</span>
                </div>
              </div>
              <span className="text-accent text-[10px] font-bold bg-accent/10 px-2 py-0.5 rounded-full border border-accent/20">
                ✓ Logged In
              </span>
            </div>
          )}

          {/* Booking Summary */}
          <div className="bg-elevated border border-border rounded-xl py-3.5 px-4 mb-4">
            <div className="font-display text-[13px] font-semibold text-text-secondary mb-2.5 uppercase tracking-[0.06em]">
              Slot Details
            </div>

            {[
              { label: '📅 Date', value: formatDate(selectedDate) },
              { label: '⏰ Time', value: timeDisplay },
              { label: '📍 Location', value: turf.location },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between items-start mb-2 gap-2">
                <span className="text-[13px] text-text-secondary shrink-0">{label}</span>
                <span className="text-[13px] font-medium text-right text-text-primary">{value}</span>
              </div>
            ))}

            <div className="h-px bg-border my-3" />

            <div className="flex justify-between items-center mb-1">
              <span className="text-sm text-text-secondary">Total booking cost</span>
              <span className="font-display text-[20px] font-extrabold text-accent">
                {formatCurrency(totalAmount)}
              </span>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-xs flex items-start gap-2 animate-shake">
              <span className="text-sm shrink-0">⚠️</span>
              <span className="leading-snug">{error}</span>
            </div>
          )}

          {/* Venue Payment Note */}
          <div className="bg-card border border-border rounded-xl px-4 py-3 mb-5 flex items-center justify-between text-xs">
            <div>
              <div className="text-sm font-semibold text-text-primary">Pay at Venue 🏟️</div>
              <div className="text-[11px] text-text-secondary">Pay total amount directly to arena owner on arrival</div>
            </div>
            <span className="text-accent font-display font-black">{formatCurrency(totalAmount)}</span>
          </div>

          {/*
          // ── Payment Breakdown (Razorpay flow - uncomment when payment credentials are ready) ──
          <div className="bg-card border border-border rounded-xl px-4 py-3.5 mb-5 space-y-2.5">
            <div className="text-[11px] font-bold text-text-secondary uppercase tracking-wider mb-1">
              💳 Payment Breakdown
            </div>
            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm font-semibold text-text-primary">Pay Now (Razorpay)</div>
                <div className="text-[11px] text-text-secondary">Booking confirmation fee</div>
              </div>
              <span className="text-accent font-display font-black text-lg">{formatCurrency(BOOKING_FEE)}</span>
            </div>
            <div className="h-px bg-border" />
            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm font-semibold text-text-primary">Pay at Venue</div>
                <div className="text-[11px] text-text-secondary">Cash / UPI directly to owner</div>
              </div>
              <span className="text-text-primary font-display font-bold">{formatCurrency(dueAtVenue)}</span>
            </div>
          </div>
          */}

          {/* CTA */}
          <button
            onClick={handleConfirmBooking}
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-accent text-white font-display font-bold text-[15px] py-3.5 px-6 rounded-full border-none cursor-pointer transition-all duration-200 ease-in-out shadow-[0_4px_20px_var(--color-accent-glow)] min-h-13 hover:bg-[#FF7A7F] hover:shadow-[0_6px_28px_rgba(255,90,95,0.45)] hover:-translate-y-px disabled:opacity-50"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                Confirming Booking...
              </span>
            ) : (
              '⚽ Confirm Booking'
            )}
          </button>

          <p className="text-[11px] text-text-secondary text-center mt-2.5">
            Instant booking confirmation · Pay directly to arena owner at the venue
          </p>
        </div>
      </div>
    </>
  );
}
