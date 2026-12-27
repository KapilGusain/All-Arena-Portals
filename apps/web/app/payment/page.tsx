'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { formatCurrency, formatDate, formatHour, slugify } from '@/lib/utils';
import Navbar from '@/components/ui/Navbar';

declare global {
  interface Window {
    Razorpay: any;
  }
}

/** Load Razorpay checkout.js script once */
function useRazorpayScript() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (window.Razorpay) { setLoaded(true); return; }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => setLoaded(true);
    document.body.appendChild(script);
    return () => { document.body.removeChild(script); };
  }, []);
  return loaded;
}

function PaymentContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const razorpayReady = useRazorpayScript();

  // ── Parse URL params ──────────────────────────────────────────────────────
  const turfId = params.get('turfId') ?? '';
  const turfName = params.get('turf') ?? '';
  const date = params.get('date') ?? '';
  const slotsStr = params.get('slots') ?? '';
  const location = params.get('location') ?? '';
  const mapUrl = params.get('mapUrl') ?? '';
  const courtNumber = Number(params.get('court') ?? '1') || 1;
  const courtCount = Number(params.get('courtCount') ?? '1') || 1;
  const pricePerHour = Number(params.get('pricePerHour') ?? 0);

  const slots = slotsStr
    ? slotsStr.split(',').map(Number).sort((a, b) => a - b)
    : [];

  const totalAmount = pricePerHour * slots.length;
  const bookingFee = 100;
  const dueAtVenue = totalAmount - bookingFee;

  const timeDisplay =
    slots.length === 0
      ? '—'
      : slots.length === 1
        ? `${formatHour(slots[0])} – ${formatHour(slots[0] + 1)}`
        : `${formatHour(slots[0])} – ${formatHour(slots[slots.length - 1] + 1)} (${slots.length} hrs)`;

  const [step, setStep] = useState<'review' | 'processing' | 'success' | 'error'>('review');
  const [errorMsg, setErrorMsg] = useState('');
  const [bookingRef, setBookingRef] = useState('');
  const [paying, setPaying] = useState(false);

  // Guard: redirect to login if not authenticated
  useEffect(() => {
    if (!user && !turfId) return;
    if (!user) {
      const currentQuery = params.toString();
      const returnUrl = currentQuery ? `/payment?${currentQuery}` : '/payment';
      router.replace(
        `/login?redirect=${encodeURIComponent(returnUrl)}`
      );
    }
  }, [user, turfId, params, router]);

  // Guard: missing params
  if (!turfId || !date || slots.length === 0) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center px-4 text-center gap-4">
        <div className="text-5xl">⚠️</div>
        <h1 className="font-display text-xl font-bold">Invalid Payment Link</h1>
        <p className="text-text-secondary text-sm">Missing booking details. Please go back and try again.</p>
        <button
          onClick={() => router.back()}
          className="mt-2 px-6 py-3 rounded-full bg-accent text-white font-bold"
        >
          ← Go Back
        </button>
      </main>
    );
  }

  async function handlePay() {
    if (!razorpayReady) {
      setErrorMsg('Payment SDK not loaded. Please refresh.');
      return;
    }
    setStep('processing');
    setPaying(true);
    setErrorMsg('');

    try {
      // 1. Create Razorpay order on server
      const orderRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turfId,
          date,
          courtNumber,
          slots,
          userName: user?.name ?? '',
          userPhone: user?.phone ?? '',
          userEmail: user?.email ?? null,
        }),
      });

      const orderData = await orderRes.json();

      if (!orderRes.ok) {
        setStep('error');
        setErrorMsg(orderData.error ?? 'Failed to create payment order. Please try again.');
        return;
      }

      const { orderId, amount, currency, keyId } = orderData;

      // 2. Open Razorpay checkout
      await new Promise<void>((resolve, reject) => {
        const options = {
          key: keyId,
          amount,
          currency,
          name: 'AllArena',
          description: `Booking: ${turfName} · ${formatDate(date)} · ${timeDisplay}`,
          order_id: orderId,
          prefill: {
            name: user?.name ?? '',
            contact: user?.phone ?? '',
            email: user?.email ?? '',
          },
          theme: { color: '#FF5A5F' },
          modal: {
            ondismiss() {
              reject(new Error('PAYMENT_CANCELLED'));
            },
          },
          handler: async function (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) {
            try {
              // 3. Verify signature and create booking on server
              const verifyRes = await fetch('/api/payments/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                }),
              });

              const verifyData = await verifyRes.json();

              if (!verifyRes.ok || !verifyData.success) {
                reject(new Error(verifyData.error ?? 'Verification failed'));
                return;
              }

              setBookingRef(verifyData.bookingRef);
              setStep('success');

              // Navigate to confirm page after short delay
              setTimeout(() => {
                router.replace(
                  `/booking/confirm?id=${verifyData.bookingRef}&turf=${encodeURIComponent(turfName)}&date=${date}&court=${courtNumber}&courtCount=${courtCount}&slots=${slots.join(',')}&amount=${totalAmount}&name=${encodeURIComponent(user?.name ?? '')}&location=${encodeURIComponent(location)}&mapUrl=${encodeURIComponent(mapUrl)}&paid=${bookingFee}&paymentId=${response.razorpay_payment_id}`
                );
              }, 2200);

              resolve();
            } catch (e: any) {
              reject(e);
            }
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (response: any) => {
          reject(new Error(response?.error?.description ?? 'Payment failed'));
        });
        rzp.open();
      });
    } catch (err: any) {
      if (err?.message === 'PAYMENT_CANCELLED') {
        setStep('review'); // User dismissed — go back to review
        setPaying(false);
        return;
      }
      setStep('error');
      setPaying(false);
      setErrorMsg(err?.message ?? 'Something went wrong. Please try again.');
    }
  }

  // ── Success screen ────────────────────────────────────────────────────────
  if (step === 'success') {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center px-4 pb-24">
        <div className="text-center animate-scale-in">
          <div className="w-20 h-20 rounded-full bg-accent-subtle border-2 border-accent flex items-center justify-center text-4xl mx-auto shadow-[0_0_40px_var(--color-accent-glow)] mb-6">
            ✅
          </div>
          <h1 className="font-display text-2xl font-black mb-2">Payment Successful!</h1>
          <p className="text-text-secondary text-sm mb-1">
            Booking Ref:{' '}
            <span className="text-accent font-bold font-mono">{bookingRef}</span>
          </p>
          <p className="text-text-secondary text-xs">Redirecting to your booking confirmation…</p>
          <div className="mt-4 flex justify-center">
            <div className="w-5 h-5 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
          </div>
        </div>
      </main>
    );
  }

  // ── Processing screen ─────────────────────────────────────────────────────
  if (step === 'processing') {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center px-4 pb-24 gap-5">
        <div className="w-16 h-16 border-4 border-accent/20 border-t-accent rounded-full animate-spin" />
        <div className="text-center">
          <div className="font-display text-lg font-bold mb-1">Opening Payment Gateway</div>
          <div className="text-text-secondary text-sm">Secure checkout powered by Razorpay</div>
        </div>
      </main>
    );
  }

  // ── Review / Error screens ────────────────────────────────────────────────
  return (
    <main className="min-h-dvh pb-28 px-4 pt-6 max-w-md mx-auto">
      {/* Page header */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => router.back()}
          className="w-9 h-9 flex items-center justify-center bg-elevated border border-border rounded-xl text-text-secondary hover:border-accent transition-colors cursor-pointer"
          aria-label="Go back"
        >
          ←
        </button>
        <div>
          <h1 className="font-display text-lg font-extrabold">Complete Booking</h1>
          <p className="text-text-muted text-xs">Secure payment · Slots reserved instantly</p>
        </div>
      </div>

      {/* ── Booking summary card ── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden mb-4 shadow-lg">
        {/* Green header */}
        <div className="bg-linear-to-r from-accent/20 to-accent/5 border-b border-border px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="font-display text-lg font-extrabold text-text-primary truncate">{turfName}</div>
              <div className="text-text-secondary text-xs mt-0.5 flex items-center gap-1">
                <span>📍</span> {location}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-accent font-display text-xl font-black">{formatCurrency(totalAmount)}</div>
              <div className="text-text-secondary text-[10px]">total</div>
            </div>
          </div>
        </div>

        {/* Details */}
        <div className="px-5 py-4 space-y-3">
          {[
            { icon: '📅', label: 'Date', value: formatDate(date) },
            { icon: '⏰', label: 'Time', value: timeDisplay },
            { icon: '🎟️', label: 'Slots', value: `${slots.length} hour${slots.length > 1 ? 's' : ''}` },
            { icon: '💰', label: 'Rate', value: `${formatCurrency(pricePerHour)} / hr` },
          ].map(({ icon, label, value }) => (
            <div key={label} className="flex justify-between items-center text-sm">
              <span className="text-text-secondary flex items-center gap-1.5">
                <span>{icon}</span> {label}
              </span>
              <span className="font-semibold text-text-primary">{value}</span>
            </div>
          ))}

          {user && (
            <>
              <div className="h-px bg-border" />
              <div className="flex justify-between items-center text-sm">
                <span className="text-text-secondary flex items-center gap-1.5">
                  <span>👤</span> Booked as
                </span>
                <span className="font-semibold text-text-primary text-right">
                  {user.name}
                  <span className="text-text-secondary font-normal ml-1 font-mono text-xs">({user.phone})</span>
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Payment breakdown card ── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden mb-4">
        <div className="px-5 py-4">
          <h2 className="font-display text-sm font-bold text-text-primary mb-4 uppercase tracking-wider">
            💳 Payment Breakdown
          </h2>

          <div className="space-y-3">
            {/* Booking fee */}
            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm font-semibold text-text-primary">Booking Fee</div>
                <div className="text-xs text-text-secondary">Pay now to confirm your slot</div>
              </div>
              <div className="text-right">
                <div className="text-accent font-display font-black text-xl">{formatCurrency(bookingFee)}</div>
                <div className="text-[10px] text-text-secondary">via Razorpay</div>
              </div>
            </div>

            <div className="h-px bg-border" />

            {/* Due at venue */}
            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm font-semibold text-text-primary">Due at Venue</div>
                <div className="text-xs text-text-secondary">Pay directly to arena owner on arrival</div>
              </div>
              <div className="text-right">
                <div className="font-display font-bold text-lg text-text-primary">{formatCurrency(dueAtVenue)}</div>
                <div className="text-[10px] text-text-secondary">cash / UPI at venue</div>
              </div>
            </div>

            <div className="h-px bg-border" />

            {/* Total */}
            <div className="flex justify-between items-center bg-elevated rounded-xl px-3.5 py-3">
              <span className="text-sm text-text-secondary font-medium">Total (Booking + Venue)</span>
              <span className="font-display font-black text-lg text-text-primary">{formatCurrency(totalAmount)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Info note ── */}
      <div className="flex gap-3 bg-blue-500/5 border border-blue-500/15 rounded-xl p-4 mb-5">
        <span className="text-lg shrink-0">ℹ️</span>
        <p className="text-xs text-text-secondary leading-relaxed">
          <strong className="text-text-primary">How it works:</strong> Pay ₹100 now to instantly lock your slot.
          The remaining <strong className="text-text-primary">{formatCurrency(dueAtVenue)}</strong> is paid directly to the
          arena owner when you arrive at the venue.
        </p>
      </div>

      {/* ── Security badges ── */}
      <div className="flex items-center justify-center gap-4 mb-5 flex-wrap">
        {[
          { icon: '🔒', text: '256-bit SSL' },
          { icon: '🛡️', text: 'Secure Payment' },
          { icon: '⚡', text: 'Instant Confirmation' },
        ].map(({ icon, text }) => (
          <div key={text} className="flex items-center gap-1.5 text-[11px] text-text-muted">
            <span>{icon}</span>
            <span>{text}</span>
          </div>
        ))}
      </div>

      {/* ── Error banner ── */}
      {step === 'error' && errorMsg && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-4 flex items-start gap-3">
          <span className="text-red-400 text-lg shrink-0">⚠️</span>
          <div>
            <div className="text-red-400 font-semibold text-sm mb-0.5">Payment Failed</div>
            <p className="text-red-300/80 text-xs leading-relaxed">{errorMsg}</p>
            <button
              onClick={() => { setStep('review'); setErrorMsg(''); }}
              className="mt-2 text-xs text-red-400 underline underline-offset-2 cursor-pointer"
            >
              Try again →
            </button>
          </div>
        </div>
      )}

      {/* ── CTA ── */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 bg-[rgba(13,15,20,0.97)] backdrop-blur-md border-t border-border z-50">
        <button
          onClick={handlePay}
          disabled={!razorpayReady || paying}
          className="w-full flex items-center justify-center gap-2 bg-accent text-white font-display font-bold text-[16px] py-4 px-6 rounded-full cursor-pointer transition-all duration-200 shadow-[0_4px_24px_rgba(255,90,95,0.4)] hover:bg-[#FF7A7F] hover:shadow-[0_6px_32px_rgba(255,90,95,0.5)] hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0"
        >
          {!razorpayReady ? (
            <>
              <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              Loading…
            </>
          ) : (
            <>
              🔐 Pay {formatCurrency(bookingFee)} to Confirm Slot
            </>
          )}
        </button>
        <p className="text-center text-[11px] text-text-muted mt-2">
          Powered by{' '}
          <span className="text-text-secondary font-semibold">Razorpay</span>
          {' '}· Your card details are never stored by us
        </p>
      </div>
    </main>
  );
}

export default function PaymentPage() {
  return (
    <>
      <Suspense
        fallback={
          <div className="min-h-dvh flex items-center justify-center text-text-secondary text-sm">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
              Loading payment details…
            </div>
          </div>
        }
      >
        <PaymentContent />
      </Suspense>
      <Navbar />
    </>
  );
}
