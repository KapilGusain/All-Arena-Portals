'use client';

import { useRouter } from 'next/navigation';
import { formatCurrency, formatDate, formatHour, slugify } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';

export interface BookingTurfData {
  id: string;
  slug?: string | null;
  name: string;
  location: string;
  pricePerHour: number;
}

interface BookingModalProps {
  turf: BookingTurfData;
  selectedDate: string;
  selectedSlots: number[];
  onClose: () => void;
}

const BOOKING_FEE = 100;

export default function BookingModal({
  turf,
  selectedDate,
  selectedSlots,
  onClose,
}: BookingModalProps) {
  const router = useRouter();
  const { user } = useAuth();

  const totalAmount = turf.pricePerHour * selectedSlots.length;
  const dueAtVenue = totalAmount - BOOKING_FEE;

  const sortedSlots = [...selectedSlots].sort((a, b) => a - b);
  const timeDisplay =
    sortedSlots.length === 1
      ? `${formatHour(sortedSlots[0])} – ${formatHour(sortedSlots[0] + 1)}`
      : `${formatHour(sortedSlots[0])} – ${formatHour(sortedSlots[sortedSlots.length - 1] + 1)} (${sortedSlots.length} hrs)`;

  const turfSlug = turf.slug || slugify(turf.name) || turf.id;

  function handleProceedToPayment() {
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(`/turfs/${turfSlug}`)}`);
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
              <div className="text-[13px] text-text-secondary">{turf.name}</div>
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
                  href={`/login?redirect=${encodeURIComponent(`/turfs/${turfSlug}`)}`}
                  className="px-3 py-1 bg-elevated border border-border rounded-lg text-white font-semibold hover:border-accent"
                >
                  Sign In →
                </a>
                <a
                  href={`/register?redirect=${encodeURIComponent(`/turfs/${turfSlug}`)}`}
                  className="px-3 py-1 bg-accent/20 border border-accent/40 text-accent rounded-lg font-bold hover:bg-accent hover:text-black"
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

          {/* Payment Breakdown */}
          <div className="bg-card border border-border rounded-xl px-4 py-3.5 mb-5 space-y-2.5">
            <div className="text-[11px] font-bold text-text-secondary uppercase tracking-wider mb-1">
              💳 Payment Breakdown
            </div>

            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm font-semibold text-text-primary">Pay Now (Razorpay)</div>
                <div className="text-[11px] text-text-muted">Booking confirmation fee</div>
              </div>
              <span className="text-accent font-display font-black text-lg">{formatCurrency(BOOKING_FEE)}</span>
            </div>

            <div className="h-px bg-border" />

            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm font-semibold text-text-primary">Pay at Venue</div>
                <div className="text-[11px] text-text-muted">Cash / UPI directly to owner</div>
              </div>
              <span className="text-text-primary font-display font-bold text-base">{formatCurrency(dueAtVenue)}</span>
            </div>
          </div>

          {/* CTA */}
          <button
            onClick={handleProceedToPayment}
            className="w-full flex items-center justify-center gap-2 bg-accent text-black font-display font-bold text-[15px] py-3.5 px-6 rounded-full border-none cursor-pointer transition-all duration-200 ease-in-out shadow-[0_4px_20px_var(--color-accent-glow)] min-h-13 hover:bg-[#1aff88] hover:shadow-[0_6px_28px_rgba(0,230,118,0.45)] hover:-translate-y-px"
          >
            🔐 Proceed to Pay {formatCurrency(BOOKING_FEE)}
          </button>

          <p className="text-[11px] text-text-secondary text-center mt-2.5">
            Secure checkout powered by{' '}
            <span className="font-semibold text-text-primary">Razorpay</span>
            {' '}· Slots locked instantly after payment
          </p>
        </div>
      </div>
    </>
  );
}
