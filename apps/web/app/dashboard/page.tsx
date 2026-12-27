'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Navbar from '@/components/ui/Navbar';
import SignOutButton from '@/components/ui/SignOutButton';
import {
  AlertIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  LogOutIcon,
  MapPinIcon,
  RefreshIcon,
  SearchIcon,
  ShareIcon,
  StarIcon,
  UserIcon,
} from '@/components/ui/Icons';
import { useAuth } from '@/lib/auth-context';
import {
  formatHourRange,
  DEFAULT_TURF_IMAGE,
  slugify,
  formatCurrency,
  formatDate,
  formatHour,
} from '@/lib/utils';

interface BookingReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

interface BookingFromDB {
  id: string;
  bookingRef: string;
  turfId: string;
  turf: {
    id?: string;
    name: string;
    location: string;
    images: string[];
    city: string;
    slug?: string | null;
    mapUrl?: string | null;
    courtCount?: number;
  } | null;
  userName: string;
  userPhone: string;
  date: string;
  courtNumber?: number;
  slots: number[];
  totalAmount: number;
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  review?: BookingReview | null;
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: '' };
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  if (s <= 1) return { score: s, label: 'Weak', color: '#E5484D' };
  if (s <= 2) return { score: s, label: 'Fair', color: '#E5B84B' };
  if (s <= 3) return { score: s, label: 'Good', color: '#A1A6A3' };
  return { score: s, label: 'Strong', color: '#4CC38A' };
}

function StatusBadge({ status }: { status: string }) {
  const config =
    status === 'CONFIRMED'
      ? { dot: 'bg-purple', text: 'text-purple border-purple/30 bg-purple-subtle', label: 'Confirmed' }
      : status === 'COMPLETED'
      ? { dot: 'bg-text-secondary', text: 'text-text-secondary border-border bg-elevated', label: 'Completed' }
      : { dot: 'bg-danger', text: 'text-danger border-danger/30 bg-danger-subtle', label: 'Cancelled' };

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border ${config.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} aria-hidden="true" />
      {config.label}
    </span>
  );
}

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
  const [nowMs] = useState(() => Date.now());

  const bookingStartDateTime = (() => {
    const earliest = Math.min(...booking.slots);
    const [year, month, day] = booking.date.split('-').map(Number);
    return new Date(year, month - 1, day, earliest, 0, 0);
  })();
  const hoursUntil = (bookingStartDateTime.getTime() - nowMs) / (1000 * 60 * 60);
  const refundEligible = hoursUntil >= 3;

  const handleConfirm = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      const res = await fetch(`/api/bookings/${booking.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel', confirmNoRefund: !refundEligible }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCancelError(data.error || 'Failed to cancel');
        setCancelling(false);
        return;
      }
      onCancelled(booking.id);
      onClose();
    } catch {
      setCancelError('Network error. Please try again.');
      setCancelling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-sm bg-card border border-border rounded-2xl p-5 space-y-4">
        <div className="space-y-1">
          <h3 className="font-display font-medium text-text-primary text-lg">
            Cancel booking?
          </h3>
          <p className="text-xs text-text-secondary">
            {booking.turf?.name ?? 'Sports Turf'} · <span className="font-mono">{booking.date}</span>
          </p>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5 space-y-2">
          <p className="text-xs font-medium text-text-primary">Refund policy</p>
          <p className="text-xs text-text-secondary leading-relaxed">
            Full refund applies when cancelled at least 3 hours before kickoff. Cancellations within 3 hours are non-refundable.
          </p>
          <div
            className={`text-xs font-medium px-3 py-2 rounded-lg border ${
              refundEligible
                ? 'bg-purple-subtle border-purple/30 text-purple'
                : 'bg-danger-subtle border-danger/30 text-danger'
            }`}
          >
            {refundEligible ? 'Eligible for refund' : 'Not eligible for refund (within 3-hour window)'}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-surface border border-border rounded-lg p-2.5">
            <p className="text-text-muted text-[11px] mb-0.5">Reference</p>
            <p className="font-mono font-medium text-text-primary">{booking.bookingRef}</p>
          </div>
          <div className="bg-surface border border-border rounded-lg p-2.5">
            <p className="text-text-muted text-[11px] mb-0.5">Slots</p>
            <p className="font-mono font-medium text-text-primary tabular-nums">
              {booking.slots.map(formatHourRange).join(', ')}
            </p>
          </div>
        </div>

        {cancelError && (
          <div className="flex items-center gap-2 p-2.5 bg-danger-subtle border border-danger/30 rounded-lg text-danger text-xs">
            <AlertIcon className="w-4 h-4 shrink-0" />
            <span>{cancelError}</span>
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={cancelling}
            className="flex-1 h-10 rounded-lg bg-elevated border border-border text-text-primary text-xs font-medium hover:border-white/20 disabled:opacity-50 cursor-pointer"
          >
            Keep booking
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={cancelling}
            className="flex-1 h-10 rounded-lg bg-danger hover:bg-danger/90 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
          >
            {cancelling ? 'Cancelling…' : 'Confirm cancel'}
          </button>
        </div>
      </div>
    </div>
  );
}

function buildShareMessage(b: BookingFromDB, displayStatus: string): string {
  const turfName = b.turf?.name ?? 'Sports Turf';
  const location = b.turf?.location ?? '';
  const mapUrl = b.turf?.mapUrl ?? '';
  const locationLink =
    mapUrl ||
    (location
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${turfName} ${location}`)}`
      : '');
  const sortedSlots = [...b.slots].sort((a, c) => a - c);
  const timeDisplay =
    sortedSlots.length === 1
      ? `${formatHour(sortedSlots[0])} – ${formatHour(sortedSlots[0] + 1)}`
      : sortedSlots.length > 1
      ? `${formatHour(sortedSlots[0])} – ${formatHour(sortedSlots[sortedSlots.length - 1] + 1)} (${sortedSlots.length} hrs)`
      : '—';

  return [
    `AllArena Booking Summary`,
    `Venue: ${turfName}`,
    (b.turf?.courtCount ?? 1) > 1 ? `Court: Court ${b.courtNumber ?? 1}` : '',
    location ? (locationLink ? `Location: ${location}\nMap: ${locationLink}` : `Location: ${location}`) : '',
    `Date: ${b.date ? formatDate(b.date) : '—'}`,
    `Time: ${timeDisplay}`,
    b.userName ? `Booked by: ${b.userName}` : '',
    `Booking ID: ${b.bookingRef}`,
    `Total: ${formatCurrency(b.totalAmount)}`,
    `Status: ${displayStatus}`,
  ]
    .filter(Boolean)
    .join('\n');
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very good',
  5: 'Excellent',
};

function BookingRatingSection({
  bookingId,
  turfName,
  review,
  onRated,
}: {
  bookingId: string;
  turfName: string;
  review?: BookingReview | null;
  onRated: (bookingId: string, review: BookingReview) => void;
}) {
  const [selectedRating, setSelectedRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  if (review) {
    return (
      <div className="bg-surface border border-border rounded-lg p-3 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-text-secondary">Your rating</span>
          <div className="flex items-center gap-1" aria-label={`Rated ${review.rating} out of 5`}>
            {[1, 2, 3, 4, 5].map((star) => (
              <StarIcon
                key={star}
                className={`w-3.5 h-3.5 ${
                  star <= review.rating
                    ? 'text-warning fill-warning'
                    : 'text-text-muted/30'
                }`}
              />
            ))}
            <span className="font-mono text-xs font-medium text-text-primary ml-1 tabular-nums">
              {review.rating}/5
            </span>
          </div>
        </div>
        {review.comment && (
          <p className="text-xs text-text-secondary leading-relaxed">{review.comment}</p>
        )}
      </div>
    );
  }

  const activeRating = hoverRating || selectedRating;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRating < 1 || selectedRating > 5 || submitting) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await fetch(`/api/bookings/${bookingId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: selectedRating,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Could not submit rating. Please try again.');
        return;
      }
      onRated(bookingId, data.review);
    } catch {
      setSubmitError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-surface border border-border rounded-lg p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <p className="text-xs font-medium text-text-primary">Rate this arena</p>
          <p className="text-[11px] text-text-muted truncate">
            {activeRating > 0
              ? RATING_LABELS[activeRating]
              : `How was your game at ${turfName}?`}
          </p>
        </div>
        <div
          className="flex items-center gap-1"
          role="group"
          aria-label={`Rate ${turfName}`}
          onMouseLeave={() => setHoverRating(0)}
        >
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = star <= activeRating;
            return (
              <button
                key={star}
                type="button"
                onClick={() => {
                  setSelectedRating(star);
                  setSubmitError('');
                }}
                onMouseEnter={() => setHoverRating(star)}
                aria-label={`Rate ${star} ${star === 1 ? 'star' : 'stars'}`}
                aria-pressed={selectedRating === star}
                className="p-0.5 rounded bg-transparent border-none cursor-pointer transition-transform hover:scale-110 focus:outline-none"
              >
                <StarIcon
                  className={`w-4 h-4 transition-colors ${
                    filled
                      ? 'text-warning fill-warning'
                      : 'text-text-muted hover:text-warning/70'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {selectedRating > 0 && (
        <div className="space-y-2 pt-1.5 border-t border-border/70">
          {submitError && (
            <p className="text-[11px] text-danger flex items-center gap-1.5">
              <AlertIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{submitError}</span>
            </p>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedRating(0);
                setSubmitError('');
              }}
              disabled={submitting}
              className="h-8 px-2.5 rounded-md bg-transparent border border-border text-text-secondary hover:text-text-primary text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Clear
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-8 px-3 rounded-md bg-accent hover:bg-[#FF6E73] text-[#111312] font-display font-semibold text-xs cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Submitting…' : 'Submit rating'}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

function PastBookingRow({
  b,
  onRated,
}: {
  b: BookingFromDB;
  onRated?: (bookingId: string, review: BookingReview) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const sortedSlots = [...b.slots].sort((a, b2) => a - b2);
  const firstSlot = sortedSlots[0] ?? 0;
  const lastSlot = sortedSlots[sortedSlots.length - 1] ?? firstSlot;
  const turfName = b.turf?.name ?? 'Sports Turf';
  const turfSlug = b.turf?.slug || (b.turf ? slugify(b.turf.name) : '') || b.turfId;
  const initial = turfName.trim()[0]?.toUpperCase() || 'A';

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden transition-colors hover:border-white/15">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left bg-transparent border-none cursor-pointer"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-elevated border border-border text-text-secondary font-display font-medium text-xs flex items-center justify-center shrink-0">
            {initial}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-sm font-medium text-text-primary truncate">
                {turfName}
              </span>
              <StatusBadge status={b.status} />
            </div>
            <div className="flex items-center gap-3 flex-wrap text-xs text-text-muted font-mono tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{formatDate(b.date)}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ClockIcon className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {formatHour(firstSlot)} – {formatHour(lastSlot + 1)}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-sm font-medium text-text-primary tabular-nums">
            {formatCurrency(b.totalAmount)}
          </span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`w-4 h-4 text-text-muted transition-transform duration-150 ${
              expanded ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-3 border-t border-border/70 space-y-3 bg-surface/40">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
            <span>
              Ref: <span className="font-mono text-text-primary">{b.bookingRef}</span>
            </span>
            {b.turf?.location && (
              <span className="inline-flex items-center gap-1 text-text-muted truncate">
                <MapPinIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{b.turf.location}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {sortedSlots.map((slot) => (
              <span
                key={slot}
                className="font-mono text-[11px] bg-elevated border border-border text-text-secondary px-2 py-0.5 rounded-md tabular-nums"
              >
                {formatHourRange(slot)}
              </span>
            ))}
          </div>

          {b.status === 'COMPLETED' && onRated && (
            <BookingRatingSection
              bookingId={b.id}
              turfName={turfName}
              review={b.review}
              onRated={onRated}
            />
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Link
              href={`/turfs/${turfSlug}?tab=book`}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-elevated border border-border text-xs font-medium text-text-primary hover:border-white/20 no-underline"
            >
              <span>Book again</span>
              <ArrowRightIcon className="w-3 h-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function BookingCard({
  b,
  onCancel,
  onRated,
}: {
  b: BookingFromDB;
  onCancel?: (b: BookingFromDB) => void;
  onRated?: (bookingId: string, review: BookingReview) => void;
}) {
  const [copyToast, setCopyToast] = useState(false);
  const [nowMs] = useState(() => Date.now());
  const rawImage = b.turf?.images?.[0]?.trim() || DEFAULT_TURF_IMAGE;
  const [imgSrc, setImgSrc] = useState(rawImage);
  const turfName = b.turf?.name ?? 'Sports Turf';
  const turfSlug = b.turf?.slug || (b.turf?.name ? slugify(b.turf.name) : b.turfId);
  const turfUrl = `/turfs/${turfSlug}`;

  const isEnded = (() => {
    if (!b.slots.length) return false;
    const lastSlot = Math.max(...b.slots);
    const [year, month, day] = b.date.split('-').map(Number);
    const endTime = new Date(year, month - 1, day, lastSlot + 1, 0, 0);
    return endTime.getTime() <= nowMs;
  })();

  const displayStatus = b.status === 'CONFIRMED' && isEnded ? 'COMPLETED' : b.status;

  const handleShare = async () => {
    const shareText = buildShareMessage(b, displayStatus);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Booking: ${turfName} (${b.bookingRef})`,
          text: shareText,
        });
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'AbortError' && navigator.clipboard) {
          await navigator.clipboard.writeText(shareText);
          setCopyToast(true);
          setTimeout(() => setCopyToast(false), 2500);
        }
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareText);
      setCopyToast(true);
      setTimeout(() => setCopyToast(false), 2500);
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <Link
        href={turfUrl}
        className="block relative h-36 overflow-hidden bg-elevated group no-underline"
        title="Open details"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt={b.turf?.name ?? 'Arena'}
          onError={() => setImgSrc(DEFAULT_TURF_IMAGE)}
          className="w-full h-full object-cover transition-opacity duration-150 group-hover:opacity-90"
        />
        <div className="absolute inset-0 bg-linear-to-t from-base/90 via-base/30 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display font-medium text-text-primary text-base leading-tight truncate">
              {b.turf?.name ?? 'Sports Arena'}
            </p>
            <p className="text-xs text-text-secondary mt-1 flex items-center gap-1 truncate">
              <MapPinIcon className="w-3.5 h-3.5 text-text-muted shrink-0" />
              <span className="truncate">{b.turf?.location ?? 'Location'}</span>
            </p>
          </div>
          <StatusBadge status={displayStatus} />
        </div>
      </Link>

      <div className="p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="bg-surface border border-border rounded-lg p-2.5">
            <p className="text-text-muted text-[11px] mb-0.5">Booking ref</p>
            <p className="font-mono font-medium text-text-primary">{b.bookingRef}</p>
          </div>
          <div className="bg-surface border border-border rounded-lg p-2.5">
            <p className="text-text-muted text-[11px] mb-0.5">Date</p>
            <p className="font-mono font-medium text-text-primary flex items-center gap-1.5 tabular-nums">
              <CalendarIcon className="w-3.5 h-3.5 text-text-muted shrink-0" />
              {b.date}
            </p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-lg p-2.5">
          <p className="text-text-muted text-[11px] mb-1.5 flex items-center gap-1.5">
            <ClockIcon className="w-3.5 h-3.5" />
            Time slots
          </p>
          <div className="flex flex-wrap gap-1.5">
            {b.slots.map((slot) => (
              <span
                key={slot}
                className="bg-elevated border border-border text-text-primary font-mono px-2 py-1 rounded-md text-[11px] tabular-nums"
              >
                {formatHourRange(slot)}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border text-xs">
          <span className="text-text-secondary">Amount paid</span>
          <span className="font-mono font-medium text-text-primary text-sm tabular-nums">
            {formatCurrency(b.totalAmount)}
          </span>
        </div>

        {displayStatus === 'COMPLETED' && onRated && (
          <BookingRatingSection
            bookingId={b.id}
            turfName={turfName}
            review={b.review}
            onRated={onRated}
          />
        )}

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
          <Link
            href={turfUrl}
            className="flex-1 min-w-28 h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-elevated border border-border text-text-primary font-medium text-xs hover:border-white/20 no-underline"
          >
            Open arena page
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            className="flex-1 min-w-28 h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-surface border border-border text-text-secondary hover:text-text-primary hover:border-white/20 font-medium text-xs cursor-pointer"
            onClick={handleShare}
            id={`share-booking-btn-${b.id}`}
          >
            {copyToast ? (
              <>
                <CheckIcon className="w-3.5 h-3.5 text-purple" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <ShareIcon className="w-3.5 h-3.5" />
                <span>Share</span>
              </>
            )}
          </button>

          {displayStatus === 'CONFIRMED' && !isEnded && onCancel && (
            <button
              type="button"
              onClick={() => onCancel(b)}
              className="h-9 px-3 rounded-lg border border-danger/30 bg-danger-subtle text-danger text-xs font-medium hover:bg-danger/20 cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  loading = false,
}: {
  label: string;
  value: string | number;
  sub?: string;
  loading?: boolean;
}) {
  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <p className="text-xs text-text-secondary">{label}</p>
      {loading ? (
        <div className="h-7 w-16 rounded-md skeleton mt-1.5" aria-label="Loading" />
      ) : (
        <p className="font-display font-medium text-text-primary text-2xl leading-tight mt-1 tabular-nums">
          {value}
        </p>
      )}
      {sub && <p className="text-xs text-text-muted mt-1">{sub}</p>}
    </div>
  );
}

function UnauthenticatedView() {
  const [phone, setPhone] = useState('');
  const [ref, setRef] = useState('');
  const [looking, setLooking] = useState(false);
  const [lookupResult, setLookupResult] = useState<BookingFromDB | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [copyToast, setCopyToast] = useState(false);

  const handleShareLookup = async () => {
    if (!lookupResult) return;
    const turfName = lookupResult.turf?.name ?? 'Sports Arena';
    const shareText = buildShareMessage(lookupResult, lookupResult.status);

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Booking: ${turfName} (${lookupResult.bookingRef})`,
          text: shareText,
        });
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'AbortError' && navigator.clipboard) {
          await navigator.clipboard.writeText(shareText);
          setCopyToast(true);
          setTimeout(() => setCopyToast(false), 2500);
        }
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareText);
      setCopyToast(true);
      setTimeout(() => setCopyToast(false), 2500);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    if (!phone.trim() || !ref.trim()) {
      setLookupError('Enter both phone number and booking reference.');
      return;
    }
    setLooking(true);
    try {
      const res = await fetch(
        `/api/bookings/lookup?phone=${encodeURIComponent(phone.trim())}&ref=${encodeURIComponent(
          ref.trim().toUpperCase()
        )}`
      );
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || 'Booking not found.');
        return;
      }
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
      <header className="sticky top-0 z-40 h-16 bg-base/95 backdrop-blur-md border-b border-border">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-xs font-medium text-text-secondary hover:text-text-primary no-underline">
              AllArena
            </Link>
            <span className="text-text-muted text-xs">/</span>
            <h1 className="font-display text-base font-medium text-text-primary">
              Track booking
            </h1>
          </div>
          <Link
            href="/login?redirect=/dashboard"
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-elevated border border-border text-text-primary text-xs font-medium hover:border-white/20 no-underline"
          >
            Sign in
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-8 pb-28 space-y-6">
        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="font-display font-medium text-text-primary text-lg">
              Track your booking
            </h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              Enter your phone number and booking reference to view or share your slot details.
            </p>
          </div>

          <form onSubmit={handleLookup} className="space-y-3">
            <input
              type="tel"
              placeholder="Phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-11 bg-surface border border-border rounded-lg px-3.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/60"
            />
            <input
              type="text"
              placeholder="Booking reference (e.g. TRF-AB12CD34)"
              value={ref}
              onChange={(e) => setRef(e.target.value.toUpperCase())}
              className="w-full h-11 bg-surface border border-border rounded-lg px-3.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/60 font-mono"
            />
            {lookupError && (
              <div className="flex items-center gap-2 text-xs text-danger bg-danger-subtle border border-danger/30 rounded-lg px-3 py-2">
                <AlertIcon className="w-4 h-4 shrink-0" />
                <span>{lookupError}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={looking}
              className="w-full h-11 bg-accent hover:bg-[#FF6E73] text-[#111312] font-display font-semibold text-sm rounded-lg inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <SearchIcon className="w-4 h-4" />
              {looking ? 'Searching…' : 'Find booking'}
            </button>
          </form>

          {lookupResult && (
            <div className="pt-4 border-t border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono font-medium text-text-primary text-sm">
                  {lookupResult.bookingRef}
                </span>
                <StatusBadge status={lookupResult.status} />
              </div>
              <div className="space-y-1.5 text-xs text-text-secondary">
                <p className="text-text-primary font-medium text-sm">
                  {lookupResult.turf?.name ?? 'Sports Arena'}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPinIcon className="w-3.5 h-3.5 text-text-muted" />
                  {lookupResult.turf?.location ?? '—'}
                </p>
                <p className="flex items-center gap-1.5 font-mono tabular-nums">
                  <CalendarIcon className="w-3.5 h-3.5 text-text-muted" />
                  {lookupResult.date}
                </p>
                <p className="flex items-center gap-1.5 font-mono tabular-nums">
                  <ClockIcon className="w-3.5 h-3.5 text-text-muted" />
                  {lookupResult.slots.map(formatHourRange).join(', ')}
                </p>
                <p className="font-mono font-medium text-text-primary text-sm pt-1 tabular-nums">
                  {formatCurrency(lookupResult.totalAmount)}
                </p>
              </div>
              {lookupResult.status === 'COMPLETED' && (
                lookupResult.review ? (
                  <div className="bg-surface border border-border rounded-lg p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-text-secondary">Your rating</span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <StarIcon
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= lookupResult.review!.rating
                                ? 'text-warning fill-warning'
                                : 'text-text-muted/30'
                            }`}
                          />
                        ))}
                        <span className="font-mono text-xs font-medium text-text-primary ml-1 tabular-nums">
                          {lookupResult.review.rating}/5
                        </span>
                      </div>
                    </div>
                    {lookupResult.review.comment && (
                      <p className="text-xs text-text-secondary">{lookupResult.review.comment}</p>
                    )}
                  </div>
                ) : (
                  <div className="bg-surface border border-border rounded-lg p-3 flex items-center justify-between gap-3">
                    <span className="text-xs text-text-secondary">Played here? Rate this arena</span>
                    <Link
                      href="/login?redirect=/dashboard"
                      className="text-xs font-medium text-accent hover:underline no-underline shrink-0"
                    >
                      Sign in to rate
                    </Link>
                  </div>
                )
              )}
              <div className="flex gap-2 pt-2">
                <Link
                  href={`/turfs/${
                    lookupResult.turf?.slug ||
                    (lookupResult.turf?.name ? slugify(lookupResult.turf.name) : lookupResult.turfId)
                  }`}
                  className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-elevated border border-border text-text-primary font-medium text-xs hover:border-white/20 no-underline"
                >
                  Open arena page
                  <ArrowRightIcon className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={handleShareLookup}
                  className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-surface border border-border text-text-secondary hover:text-text-primary font-medium text-xs cursor-pointer"
                >
                  {copyToast ? (
                    <>
                      <CheckIcon className="w-3.5 h-3.5 text-purple" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <ShareIcon className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-elevated border border-border flex items-center justify-center text-text-secondary shrink-0">
              <UserIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-medium text-text-primary">
                Player dashboard
              </h3>
              <p className="text-xs text-text-secondary">
                Sign in for full booking history and profile settings.
              </p>
            </div>
          </div>

          <div className="flex flex-row gap-2.5">
            <Link
              href="/login?redirect=/dashboard"
              className="flex-2 h-10 bg-accent hover:bg-[#FF6E73] text-[#111312] font-display font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 no-underline"
            >
              Sign in
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/register?redirect=/dashboard"
              className="flex-1 h-10 bg-elevated border border-border text-text-primary font-medium text-xs rounded-lg hover:border-white/20 inline-flex items-center justify-center no-underline"
            >
              Create account
            </Link>
          </div>
        </div>
      </main>
      <Navbar />
    </>
  );
}

export default function DashboardPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const [bookings, setBookings] = useState<BookingFromDB[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'bookings' | 'profile'>('overview');
  const [cancelTarget, setCancelTarget] = useState<BookingFromDB | null>(null);

  const [profileNameOverride, setProfileNameOverride] = useState<string | null>(null);
  const profileName = profileNameOverride ?? user?.name ?? '';
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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

  useEffect(() => {
    if (!user?.phone) {
      setLoadingBookings(false);
      return;
    }
    let cancelled = false;
    setLoadingBookings(true);
    fetch(`/api/bookings?phone=${user.phone}`)
      .then((res) => {
        if (res.status === 401) {
          void logout();
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!cancelled && data) {
          setBookings(data.bookings ?? []);
          setError('');
        }
        if (!cancelled) setLoadingBookings(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Failed to load bookings. Please try again.');
          setLoadingBookings(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user?.phone, logout]);

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-20 rounded-2xl skeleton" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-xl skeleton" />
          ))}
        </div>
        <Navbar />
      </div>
    );
  }

  if (!user) return <UnauthenticatedView />;

  const confirmed = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const completed = bookings.filter((b) => b.status === 'COMPLETED').length;
  const totalSpent = bookings
    .filter((b) => b.status !== 'CANCELLED')
    .reduce((s, b) => s + b.totalAmount, 0);
  const totalHours = bookings
    .filter((b) => b.status !== 'CANCELLED')
    .reduce((s, b) => s + b.slots.length, 0);
  const initials = user.name
    ? user.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U';
  const pwStrength = getPasswordStrength(newPw);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (newPw && newPw !== confirmPw) {
      setProfileMsg({ type: 'err', text: 'Passwords do not match' });
      return;
    }
    if (newPw && newPw.length < 8) {
      setProfileMsg({ type: 'err', text: 'Password must be at least 8 characters' });
      return;
    }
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
      if (!res.ok) {
        setProfileMsg({ type: 'err', text: data.error || 'Update failed' });
      } else {
        setProfileMsg({ type: 'ok', text: 'Profile updated' });
        setCurrentPw('');
        setNewPw('');
        setConfirmPw('');
      }
    } catch {
      setProfileMsg({ type: 'err', text: 'Network error. Please try again.' });
    } finally {
      setProfileLoading(false);
    }
  };

  const TABS: { id: 'overview' | 'bookings' | 'profile'; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'bookings', label: `Bookings${bookings.length > 0 ? ` (${bookings.length})` : ''}` },
    { id: 'profile', label: 'Profile' },
  ];

  return (
    <>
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
      <header className="sticky top-0 z-40 h-16 bg-base/95 backdrop-blur-md border-b border-border">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-xs font-medium text-text-secondary hover:text-text-primary no-underline">
              AllArena
            </Link>
            <span className="text-text-muted text-xs">/</span>
            <h1 className="font-display text-base font-medium text-text-primary">
              Dashboard
            </h1>
          </div>

          <SignOutButton onConfirm={logout} />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 space-y-6">
        {/* Profile Summary */}
        <div className="bg-card border border-border rounded-2xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-elevated border border-border text-text-primary font-display font-medium text-base flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display font-medium text-text-primary text-lg leading-tight truncate">
              {user.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-text-secondary">
              {user.email && <span className="truncate">{user.email}</span>}
              <span className="font-mono tabular-nums">+91 {user.phone}</span>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-purple bg-purple-subtle px-2.5 py-1 rounded-md border border-purple/30 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-purple" aria-hidden="true" />
            Active
          </span>
        </div>

        {/* Tabs */}
        <div
          className="inline-flex w-full sm:w-auto rounded-lg bg-surface border border-border p-1 gap-1"
          role="tablist"
          aria-label="Dashboard sections"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 sm:flex-none h-8 px-4 rounded-md text-xs font-medium cursor-pointer transition-[color,background-color] duration-150 ${
                  isActive
                    ? 'bg-elevated text-text-primary border border-border'
                    : 'bg-transparent text-text-secondary hover:text-text-primary border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Total bookings" value={bookings.length} loading={loadingBookings} />
              <StatCard label="Confirmed" value={confirmed} sub="upcoming slots" loading={loadingBookings} />
              <StatCard label="Hours played" value={`${totalHours}h`} sub="booked on arena" loading={loadingBookings} />
              <StatCard label="Total spent" value={formatCurrency(totalSpent)} loading={loadingBookings} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                <h3 className="font-display font-medium text-sm text-text-primary">
                  Account details
                </h3>
                <div className="divide-y divide-border text-xs">
                  {[
                    { label: 'Full name', value: user.name },
                    { label: 'Email', value: user.email || 'Not set' },
                    { label: 'Phone', value: `+91 ${user.phone}` },
                    { label: 'Status', value: 'Active player' },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center justify-between py-2.5 gap-4">
                      <span className="text-text-secondary">{label}</span>
                      <span className="text-text-primary font-medium truncate">{value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {loadingBookings && bookings.length === 0 ? (
                <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                  <div className="h-4 w-32 rounded skeleton" />
                  <div className="h-24 rounded-xl skeleton" />
                </div>
              ) : bookings.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-display font-medium text-sm text-text-primary">
                      Recent booking
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('bookings')}
                      className="text-accent text-xs font-medium hover:underline cursor-pointer bg-transparent border-none p-0"
                    >
                      View all
                    </button>
                  </div>
                  <BookingCard
                    b={bookings[0]}
                    onCancel={bookings[0].status === 'CONFIRMED' ? setCancelTarget : undefined}
                  />
                </div>
              ) : !loadingBookings ? (
                <div className="bg-card border border-border rounded-2xl p-6 text-center space-y-3">
                  <p className="font-display font-medium text-text-primary text-base">
                    No bookings yet
                  </p>
                  <p className="text-xs text-text-secondary">
                    Browse available Arenas and reserve your first slot.
                  </p>
                  <Link
                    href="/"
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-accent hover:bg-[#FF6E73] text-[#111312] font-display font-semibold text-xs no-underline"
                  >
                    Explore
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        )}

        {/* Bookings Tab */}
        {activeTab === 'bookings' && (
          <div className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 p-3 bg-danger-subtle border border-danger/30 rounded-xl text-danger text-xs">
                <AlertIcon className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {loadingBookings ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Array.from({ length: 2 }).map((_, i) => (
                  <div key={i} className="bg-card border border-border rounded-xl h-72 skeleton" />
                ))}
              </div>
            ) : bookings.length === 0 ? (
              <div className="bg-card border border-border rounded-2xl flex flex-col items-center text-center gap-3 py-14 px-6">
                <div className="font-display text-lg font-medium text-text-primary">
                  No bookings yet
                </div>
                <p className="text-xs text-text-secondary max-w-xs">
                  You have not booked any sports grounds yet. Explore arenas to reserve a slot.
                </p>
                <Link
                  href="/"
                  className="no-underline inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-accent hover:bg-[#FF6E73] text-[#111312] font-display font-semibold text-xs mt-1"
                >
                  Explore
                  <ArrowRightIcon className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              (() => {
                const upcomingBookings = bookings.filter((b) => b.status === 'CONFIRMED');
                const pastBookings = bookings.filter(
                  (b) => b.status === 'COMPLETED' || b.status === 'CANCELLED'
                );
                const handleRated = (bookingId: string, review: BookingReview) =>
                  setBookings((prev) =>
                    prev.map((item) =>
                      item.id === bookingId
                        ? { ...item, status: 'COMPLETED', review }
                        : item
                    )
                  );

                return (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between text-xs text-text-secondary">
                      <span className="font-mono tabular-nums">
                        {bookings.length} {bookings.length === 1 ? 'booking' : 'bookings'} · {completed} completed
                      </span>
                      <button
                        type="button"
                        onClick={() => fetchBookings(user.phone)}
                        className="inline-flex items-center gap-1.5 text-text-secondary hover:text-text-primary cursor-pointer bg-transparent border-none p-0"
                      >
                        <RefreshIcon className="w-3.5 h-3.5" />
                        <span>Refresh</span>
                      </button>
                    </div>

                    {/* Upcoming / Future Bookings */}
                    {upcomingBookings.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="font-display font-medium text-sm text-text-primary">
                          Upcoming bookings
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {upcomingBookings.map((b) => (
                            <BookingCard
                              key={b.id}
                              b={b}
                              onCancel={setCancelTarget}
                              onRated={handleRated}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Completed & Cancelled Bookings List */}
                    {pastBookings.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="font-display font-medium text-sm text-text-secondary">
                          Completed &amp; cancelled
                        </h3>
                        <div className="space-y-2.5">
                          {pastBookings.map((b) => (
                            <PastBookingRow key={b.id} b={b} onRated={handleRated} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="max-w-xl space-y-5">
            {profileMsg && (
              <div
                className={`p-3.5 rounded-xl text-xs border flex items-center gap-2.5 ${
                  profileMsg.type === 'ok'
                    ? 'bg-purple-subtle border-purple/30 text-purple'
                    : 'bg-danger-subtle border-danger/30 text-danger'
                }`}
              >
                {profileMsg.type === 'ok' ? (
                  <CheckIcon className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertIcon className="w-4 h-4 shrink-0" />
                )}
                <span>{profileMsg.text}</span>
              </div>
            )}

            <form
              onSubmit={handleProfileSave}
              className="bg-card border border-border rounded-2xl p-5 space-y-4"
            >
              <h3 className="font-display font-medium text-base text-text-primary">
                Edit profile
              </h3>

              <div>
                <label className="block text-xs text-text-secondary mb-1.5 font-medium">
                  Full name
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileNameOverride(e.target.value)}
                  required
                  className="w-full h-11 bg-surface border border-border rounded-lg px-3.5 text-sm text-text-primary outline-none focus:border-accent/60"
                />
              </div>

              <div className="border-t border-border pt-4 space-y-3.5">
                <p className="text-xs font-medium text-text-secondary">
                  Change password <span className="text-text-muted font-normal">(optional)</span>
                </p>

                {user?.email && (
                  <div>
                    <label className="block text-xs text-text-secondary mb-1.5">
                      Current password
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrentPw ? 'text' : 'password'}
                        value={currentPw}
                        onChange={(e) => setCurrentPw(e.target.value)}
                        placeholder="Enter current password"
                        className="w-full h-11 bg-surface border border-border rounded-lg px-3.5 pr-10 text-sm text-text-primary outline-none focus:border-accent/60 placeholder:text-text-muted"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((p) => !p)}
                        aria-label={showCurrentPw ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer bg-transparent border-none p-0"
                      >
                        {showCurrentPw ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs text-text-secondary mb-1.5">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full h-11 bg-surface border border-border rounded-lg px-3.5 pr-10 text-sm text-text-primary outline-none focus:border-accent/60 placeholder:text-text-muted"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((p) => !p)}
                      aria-label={showNewPw ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer bg-transparent border-none p-0"
                    >
                      {showNewPw ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                  </div>
                  {newPw.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div
                            key={n}
                            className="h-1 flex-1 rounded-full transition-colors duration-150"
                            style={{
                              backgroundColor:
                                n <= pwStrength.score ? pwStrength.color : 'rgba(237,237,237,0.08)',
                            }}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] font-medium" style={{ color: pwStrength.color }}>
                        Strength: {pwStrength.label}
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-text-secondary mb-1.5">
                    Confirm new password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPw ? 'text' : 'password'}
                      value={confirmPw}
                      onChange={(e) => setConfirmPw(e.target.value)}
                      placeholder="Re-enter new password"
                      className={`w-full h-11 bg-surface border rounded-lg px-3.5 pr-10 text-sm text-text-primary outline-none focus:border-accent/60 placeholder:text-text-muted ${
                        confirmPw && confirmPw !== newPw ? 'border-danger' : 'border-border'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((p) => !p)}
                      aria-label={showConfirmPw ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer bg-transparent border-none p-0"
                    >
                      {showConfirmPw ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                  </div>
                  {confirmPw && confirmPw !== newPw && (
                    <p className="text-[11px] text-danger mt-1">Passwords do not match</p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={profileLoading || !profileName.trim()}
                className="w-full h-11 bg-accent hover:bg-[#FF6E73] text-[#111312] font-display font-semibold text-sm rounded-lg disabled:opacity-50 cursor-pointer"
              >
                {profileLoading ? 'Saving…' : 'Save changes'}
              </button>
            </form>

            <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-medium text-text-secondary">
                Account information
              </h4>
              <div className="divide-y divide-border text-xs">
                {[
                  { label: 'Mobile number', value: `+91 ${user.phone}` },
                  { label: 'Email address', value: user.email || 'Not configured' },
                  { label: 'Role', value: user.role || 'USER' },
                  { label: 'Status', value: 'Active player' },
                ].map(({ label, value }) => (
                  <div key={label} className="flex items-center justify-between py-2.5 gap-4">
                    <span className="text-text-secondary">{label}</span>
                    <span className="text-text-primary font-medium font-mono">{value}</span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-text-muted">
                To update your registered phone number, contact support.
              </p>
            </div>
          </div>
        )}
      </main>

      <Navbar />
    </>
  );
}
