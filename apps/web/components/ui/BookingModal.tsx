'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatCurrency, formatDate, formatHour } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';

export interface BookingTurfData {
  id: string;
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

export default function BookingModal({
  turf,
  selectedDate,
  selectedSlots,
  onClose,
}: BookingModalProps) {
  const router = useRouter();
  const { user, login } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const totalAmount = turf.pricePerHour * selectedSlots.length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) { setError('Please enter your name'); return; }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit phone number');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turfId: turf.id,
          turfName: turf.name,
          date: selectedDate,
          slots: selectedSlots,
          totalAmount,
          userName: name.trim(),
          userPhone: phone.trim(),
        }),
      });

      if (!res.ok) throw new Error('Booking failed');
      const data = await res.json();

      // Automatically set user session
      try {
        await login(phone.trim(), name.trim());
      } catch (err) {
        console.warn('Auto-login on booking warning:', err);
      }

      // Navigate to confirmation
      router.push(
        `/booking/confirm?id=${data.bookingId}&turf=${encodeURIComponent(turf.name)}&date=${selectedDate}&slots=${selectedSlots.join(',')}&amount=${totalAmount}&name=${encodeURIComponent(name.trim())}&location=${encodeURIComponent(turf.location)}`
      );
    } catch {
      setError('Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-100 animate-fade-in" onClick={onClose} role="button" aria-label="Close booking" tabIndex={0} />

      {/* Bottom Sheet */}
      <div
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-107.5 md:max-w-125 bg-surface rounded-t-3xl md:rounded-3xl border-t md:border border-border z-101 animate-slide-up max-h-[90dvh] overflow-y-auto md:bottom-6 md:shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
        role="dialog"
        aria-modal="true"
        aria-label="Confirm your booking"
      >
        <div className="w-10 h-1 bg-border rounded-full mx-auto mt-3" aria-hidden="true" />

        <div className="px-5 pt-5 pb-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-[20px] font-extrabold mb-0.5">
                Confirm Booking
              </h2>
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
              <div className="font-bold text-accent mb-1 flex items-center justify-between">
                <span>🔒 Account Required for Booking</span>
              </div>
              <p className="text-text-secondary mb-2">
                Enter your details below to log in / create an account instantly, or use dedicated pages:
              </p>
              <div className="flex gap-2">
                <a
                  href={`/login?redirect=${encodeURIComponent(`/turfs/${turf.id}`)}`}
                  className="px-3 py-1 bg-elevated border border-border rounded-lg text-white font-semibold hover:border-accent"
                >
                  Sign In →
                </a>
                <a
                  href={`/register?redirect=${encodeURIComponent(`/turfs/${turf.id}`)}`}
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
          <div className="bg-elevated border border-border rounded-md py-3.5 px-4 mb-5">
            <div className="font-display text-[13px] font-semibold text-text-secondary mb-2.5 uppercase tracking-[0.06em]">
              Booking Summary
            </div>

            {[
              { label: '📅 Date', value: formatDate(selectedDate) },
              {
                label: '⏰ Time',
                value:
                  selectedSlots.length === 1
                    ? `${formatHour(selectedSlots[0])} – ${formatHour(selectedSlots[0] + 1)}`
                    : `${formatHour(selectedSlots[0])} – ${formatHour(selectedSlots[selectedSlots.length - 1] + 1)} (${selectedSlots.length} hrs)`,
              },
              { label: '📍 Location', value: turf.location },
            ].map(({ label, value }) => (
              <div
                key={label}
                className="flex justify-between items-start mb-2 gap-2"
              >
                <span className="text-[13px] text-text-secondary shrink-0">{label}</span>
                <span className="text-[13px] font-medium text-right text-text-primary">
                  {value}
                </span>
              </div>
            ))}

            <div className="h-px bg-border my-3" />

            <div className="flex justify-between items-center">
              <span className="text-sm text-text-secondary">Total Amount</span>
              <span className="font-display text-[22px] font-extrabold text-accent">
                {formatCurrency(totalAmount)}
              </span>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit}>
            <div className="mb-3.5">
              <label
                htmlFor="booking-name"
                className="block text-xs font-semibold text-text-secondary mb-1.5 uppercase tracking-[0.06em]"
              >
                Your Name
              </label>
              <input
                id="booking-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                required
                className="w-full bg-elevated border-[1.5px] border-border rounded-md py-3 px-3.5 text-sm text-text-primary outline-none transition-colors duration-200 focus:border-accent"
              />
            </div>

            <div className="mb-5">
              <label
                htmlFor="booking-phone"
                className="block text-xs font-semibold text-text-secondary mb-1.5 uppercase tracking-[0.06em]"
              >
                Phone Number
              </label>
              <input
                id="booking-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 XXXXX XXXXX"
                required
                className="w-full bg-elevated border-[1.5px] border-border rounded-md py-3 px-3.5 text-sm text-text-primary outline-none transition-colors duration-200 focus:border-accent"
              />
            </div>

            {error && (
              <div className="bg-danger-subtle border border-[rgba(255,82,82,0.3)] rounded-md py-2.5 px-3.5 text-[13px] text-danger mb-4">
                ⚠️ {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-accent text-black font-display font-bold text-[15px] py-3.5 px-6 rounded-full border-none cursor-pointer transition-all duration-200 ease-in-out shadow-[0_4px_20px_var(--color-accent-glow)] min-h-13 hover:bg-[#1aff88] hover:shadow-[0_6px_28px_rgba(0,230,118,0.45)] hover:-translate-y-px disabled:bg-text-secondary disabled:shadow-none disabled:transform-none disabled:cursor-not-allowed disabled:text-[#666]"
              disabled={loading}
              id="confirm-booking-btn"
            >
              {loading ? (
                <>
                  <span className="inline-block w-[18px] h-[18px] border-2 border-[rgba(0,0,0,0.3)] border-t-black rounded-full animate-[spin_0.7s_linear_infinite]" />
                  Confirming Booking...
                </>
              ) : (
                <>🏟️ Confirm Booking</>
              )}
            </button>

            <p className="text-[11px] text-text-secondary text-center mt-2.5">
              ✅ Slots are auto-confirmed instantly — no waiting required.
            </p>
          </form>
        </div>
      </div>
    </>
  );
}
