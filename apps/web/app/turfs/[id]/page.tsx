'use client';

import { Suspense, use, useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { notFound, useSearchParams } from 'next/navigation';
import Navbar from '@/components/ui/Navbar';
import TurfImageGallery from '@/components/ui/TurfImageGallery';
import DateTimePicker from '@/components/ui/DateTimePicker';
import BookingModal from '@/components/ui/BookingModal';
import {
  ArrowRightIcon,
  CalendarIcon,
  ClockIcon,
  MapPinIcon,
  ShareIcon,
} from '@/components/ui/Icons';
import { formatCurrency, getNext14Days, slugify } from '@/lib/utils';
import { getSocket } from '@/lib/socket';

interface PageProps {
  params: Promise<{ id: string }>;
}

interface TurfFromDB {
  id: string;
  slug?: string | null;
  name: string;
  tagline?: string | null;
  location: string;
  city: string;
  mapUrl?: string | null;
  rating: number;
  reviewCount: number;
  pricePerHour: number;
  courtCount?: number;
  surface: string;
  size: string;
  dimensions?: string | null;
  capacity?: string | null;
  images: string[];
  amenities: { icon: string; label: string }[];
  sports: string[];
  description?: string | null;
  featured: boolean;
  badge?: string | null;
  openHour: number;
  closeHour: number;
  nightChargeNotice?: string | null;
}

interface SiblingTurf {
  id: string;
  slug?: string | null;
  name: string;
  location: string;
  city: string;
  pricePerHour: number;
  courtCount?: number;
  surface: string;
  size: string;
  sports: string[];
  images: string[];
}

function getFacilityEmoji(label: string, icon?: string): string {
  if (icon && icon.trim().length > 0) return icon.trim();
  const lower = label.toLowerCase();
  if (lower.includes('light')) return '💡';
  if (lower.includes('park')) return '🅿️';
  if (lower.includes('chang') || lower.includes('shower') || lower.includes('locker')) return '🚿';
  if (lower.includes('water') || lower.includes('refresh') || lower.includes('drink')) return '🥤';
  if (lower.includes('cctv') || lower.includes('camera') || lower.includes('security')) return '📹';
  if (lower.includes('washroom') || lower.includes('toilet') || lower.includes('restroom')) return '🚻';
  if (lower.includes('wifi') || lower.includes('wi-fi')) return '📶';
  if (lower.includes('first aid') || lower.includes('medical')) return '🩹';
  if (lower.includes('seat') || lower.includes('lounge') || lower.includes('dugout')) return '🪑';
  if (lower.includes('cafe') || lower.includes('café') || lower.includes('snack')) return '☕';
  if (lower.includes('bib') || lower.includes('ball') || lower.includes('equip') || lower.includes('gear')) return '⚽';
  return '✨';
}

function SkeletonDetail() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="h-72 sm:h-96 bg-card border border-border rounded-2xl skeleton" />
      <div className="space-y-3">
        <div className="h-7 skeleton w-2/3" />
        <div className="h-4 skeleton w-1/2" />
        <div className="h-4 skeleton w-1/3" />
      </div>
    </div>
  );
}

function TurfDetailContent({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const [turf, setTurf] = useState<TurfFromDB | null>(null);
  const [siblingTurfs, setSiblingTurfs] = useState<SiblingTurf[]>([]);
  const [loading, setLoading] = useState(true);
  const days = getNext14Days();
  const paramDate = searchParams.get('date');
  const paramSlots = searchParams.get('slots');
  const paramCourt = Number(searchParams.get('court') || '1');
  const paramTab = searchParams.get('tab');
  const paramBook = searchParams.get('book');

  const initialDate = paramDate && days.some((d) => d.dateStr === paramDate) ? paramDate : days[0].dateStr;
  const initialSlots = paramSlots ? paramSlots.split(',').map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= 23)
        .sort((a, b) => a - b)
    : [];
  const initialCourt = Number.isInteger(paramCourt) && paramCourt >= 1 ? paramCourt : 1;

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedCourt, setSelectedCourt] = useState(initialCourt);
  const [selectedSlots, setSelectedSlots] = useState<number[]>(initialSlots);
  const [showModal, setShowModal] = useState(paramBook === '1' && initialSlots.length > 0);
  const [tab, setTab] = useState<'overview' | 'book'>(
    paramTab === 'book' || (paramBook === '1' && initialSlots.length > 0) ? 'book' : 'overview'
  );
  const [bookedHoursByDate, setBookedHoursByDate] = useState<Record<string, number[]>>({});
  const [bookedHoursByCourtDate, setBookedHoursByCourtDate] = useState<Record<string, Record<number, number[]>>>({});
  const [realtimeNotice, setRealtimeNotice] = useState<string | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const handleShareTurf = async () => {
    if (!turf) return;
    const cleanSlug = turf.slug || slugify(turf.name) || turf.id;
    const shareUrl = typeof window !== 'undefined'
      ? `${window.location.origin}/turfs/${cleanSlug}`
      : `/turfs/${cleanSlug}`;

    const shareData = {
      title: `${turf.name} — Sports Arena on AllArena`,
      text: `⚽ Check out ${turf.name} in ${turf.location}, ${turf.city}! Rate: ${formatCurrency(turf.pricePerHour)}/hr. Book instant slots online:`,
      url: shareUrl,
    };

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          await navigator.clipboard.writeText(shareUrl);
          setShareToast('Link copied to clipboard');
          setTimeout(() => setShareToast(null), 2500);
        }
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setShareToast('Link copied to clipboard');
      setTimeout(() => setShareToast(null), 2500);
    }
  };

  const prevIdRef = useRef(id);

  // Fetch turf from DB (reset selection only when switching to a different arena)
  useEffect(() => {
    const controller = new AbortController();
    const switchedTurf = prevIdRef.current !== id;
    prevIdRef.current = id;

    setLoading(true);
    setTurf(null);
    setSiblingTurfs([]);
    setBookedHoursByDate({});
    setBookedHoursByCourtDate({});
    if (switchedTurf) {
      setSelectedCourt(1);
      setSelectedSlots([]);
      setShowModal(false);
    }

    fetch(`/api/turfs/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        if (controller.signal.aborted) return;
        if (d.turf) {
          setTurf(d.turf);
          setSiblingTurfs(Array.isArray(d.siblingTurfs) ? d.siblingTurfs : []);
          // If URL was opened using CUID or non-canonical format, cleanly update address bar to slug
          const cleanSlug = d.turf.slug || slugify(d.turf.name);
          if (cleanSlug && typeof window !== 'undefined' && decodeURIComponent(id) !== cleanSlug) {
            window.history.replaceState(null, '', `/turfs/${cleanSlug}${window.location.search}`);
          }
        }
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [id]);

  const fetchBookedHours = useCallback(
    async (date: string) => {
      const targetId = turf?.id || id;
      if (!targetId) return;
      try {
        const res = await fetch(
          `/api/bookings?turfId=${encodeURIComponent(targetId)}&date=${date}&courtNumber=${selectedCourt}`
        );
        if (!res.ok) return;
        const data = await res.json();
        setBookedHoursByDate((prev) => ({ ...prev, [date]: data.bookedHours ?? [] }));
        if (data.bookedHoursByCourt) {
          setBookedHoursByCourtDate((prev) => ({ ...prev, [date]: data.bookedHoursByCourt }));
        }
      } catch {
        // Silent fallback
      }
    },
    [turf?.id, id, selectedCourt]
  );

  useEffect(() => {
    const targetId = turf?.id || id;
    if (!targetId) return;
    const controller = new AbortController();
    const datesToFetch = getNext14Days()
      .slice(0, 7)
      .map((d) => d.dateStr);
    fetch(`/api/bookings/availability?turfId=${encodeURIComponent(targetId)}&dates=${datesToFetch.join(',')}`, {
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (!controller.signal.aborted) {
          if (data.availability) {
            setBookedHoursByDate((prev) => ({ ...prev, ...data.availability }));
          }
          if (data.availabilityByCourt) {
            setBookedHoursByCourtDate((prev) => ({ ...prev, ...data.availabilityByCourt }));
          }
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [turf?.id, id]);

  useEffect(() => {
    const targetId = turf?.id || id;
    if (!targetId) return;
    let cancelled = false;
    fetch(`/api/bookings?turfId=${encodeURIComponent(targetId)}&date=${selectedDate}&courtNumber=${selectedCourt}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setBookedHoursByDate((prev) => ({ ...prev, [selectedDate]: data.bookedHours ?? [] }));
          if (data.bookedHoursByCourt) {
            setBookedHoursByCourtDate((prev) => ({ ...prev, [selectedDate]: data.bookedHoursByCourt }));
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [turf?.id, id, selectedDate, selectedCourt]);

  // Realtime Socket Listener for slot updates
  useEffect(() => {
    const targetId = turf?.id || id;
    if (!targetId) return;
    const socket = getSocket();
    socket.emit('join_turf_room', targetId);

    const handleSlotUpdated = (data: {
      turfId: string;
      date: string;
      courtNumber?: number;
      bookedHours?: number[];
      payload?: { bookedHours?: number[]; courtNumber?: number } | unknown;
    }) => {
      if (data.turfId === targetId) {
        const updatedDate = data.date;
        const payloadObj = data.payload as { bookedHours?: number[]; courtNumber?: number } | undefined;
        const updatedHours = payloadObj?.bookedHours ?? data.bookedHours;
        const eventCourt = payloadObj?.courtNumber ?? data.courtNumber ?? 1;

        if (Array.isArray(updatedHours)) {
          setBookedHoursByCourtDate((prev) => ({
            ...prev,
            [updatedDate]: {
              ...(prev[updatedDate] ?? {}),
              [eventCourt]: updatedHours,
            },
          }));
          if (eventCourt === selectedCourt) {
            setBookedHoursByDate((prev) => ({ ...prev, [updatedDate]: updatedHours }));
          }
        } else {
          fetchBookedHours(updatedDate);
        }

        setRealtimeNotice('Slot availability updated');
        setTimeout(() => setRealtimeNotice(null), 4000);

        if (updatedDate === selectedDate && eventCourt === selectedCourt && Array.isArray(updatedHours)) {
          setSelectedSlots((prevSelected) => {
            const validSlots = prevSelected.filter((h) => !updatedHours.includes(h));
            if (validSlots.length !== prevSelected.length) {
              setRealtimeNotice('A slot you selected was just booked');
            }
            return validSlots;
          });
        }
      }
    };

    socket.on('slot_updated', handleSlotUpdated);

    return () => {
      socket.off('slot_updated', handleSlotUpdated);
      socket.emit('leave_turf_room', targetId);
    };
  }, [turf?.id, id, selectedDate, fetchBookedHours]);

  const handleSelectionChange = (date: string, slots: number[]) => {
    setSelectedDate(date);
    setSelectedSlots(slots);
  };

  if (loading) {
    return (
      <>
        <header className="sticky top-0 z-40 h-16 bg-base/95 backdrop-blur-md border-b border-border">
          <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center justify-center w-9 h-9 bg-elevated border border-border rounded-lg no-underline text-text-primary shrink-0"
            >
              ←
            </Link>
            <div className="flex-1 h-5 skeleton rounded-md" />
          </div>
        </header>
        <main className="pb-28">
          <SkeletonDetail />
        </main>
        <Navbar />
      </>
    );
  }

  if (!turf) return notFound();

  const operatingHours = {
    open: `${String(turf.openHour).padStart(2, '0')}:00`,
    close: `${String(turf.closeHour).padStart(2, '0')}:00`,
  };

  return (
    <>
      {/* Realtime Toast Notice */}
      {realtimeNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-elevated text-text-primary font-medium text-xs py-2 px-4 rounded-lg border border-border">
          {realtimeNotice}
        </div>
      )}
      {/* Share Toast Notice */}
      {shareToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-elevated text-text-primary font-medium text-xs py-2 px-4 rounded-lg border border-border">
          {shareToast}
        </div>
      )}

      <header className="sticky top-0 z-40 h-16 bg-base/95 backdrop-blur-md border-b border-border">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center gap-3">
          <Link
            href="/"
            aria-label="Back to home"
            className="flex items-center justify-center w-9 h-9 bg-elevated border border-border rounded-lg no-underline text-text-primary shrink-0 transition-colors hover:border-white/20"
          >
            ←
          </Link>
          <div className="flex-1 min-w-0">
            <div className="font-display text-text-primary font-medium text-sm truncate">
              {turf.name}
            </div>
            <div className="text-xs text-text-secondary truncate">{turf.location}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShareTurf}
              aria-label="Share arena link"
              title="Share this arena"
              className="flex items-center justify-center w-9 h-9 bg-elevated border border-border rounded-lg shrink-0 transition-colors hover:border-white/20 text-text-secondary hover:text-text-primary cursor-pointer"
            >
              <ShareIcon className="w-4 h-4" />
            </button>
            {turf.mapUrl && (
              <a
                href={turf.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open in maps"
                className="flex items-center justify-center w-9 h-9 bg-elevated border border-border rounded-lg shrink-0 transition-colors hover:border-white/20 text-text-secondary hover:text-text-primary"
              >
                <MapPinIcon className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>
      </header>

      <main className={`max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 ${tab === 'book' && selectedSlots.length > 0 ? 'pb-48' : 'pb-28'}`}>
        {/* ── Image Gallery ── */}
        <TurfImageGallery images={turf.images} turfName={turf.name} badge={turf.badge ?? undefined} />

        {/* ── Quick Info Row ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-text-primary">
              {turf.name}
            </h1>
            <div className="flex items-center gap-1.5 text-sm text-text-secondary">
              <MapPinIcon className="w-4 h-4 text-text-muted shrink-0" />
              <span>{turf.location}, {turf.city}</span>
            </div>
          </div>
          <div className="sm:text-right shrink-0">
            <div className="font-mono text-2xl font-medium leading-none text-text-primary tabular-nums">
              {formatCurrency(turf.pricePerHour)}
            </div>
            <div className="text-xs text-text-muted mt-1">per hour</div>
          </div>
        </div>

        {/* Sports */}
        <div className="flex items-center gap-2 flex-wrap">
          {turf.sports.map((s) => (
            <span
              key={s}
              className="inline-flex items-center bg-surface text-text-secondary border border-border rounded-md py-1 px-2.5 text-xs font-medium"
            >
              {s}
            </span>
          ))}
        </div>

        {/* ── Tab Switcher ── */}
        <div className="flex bg-surface rounded-xl p-1 border border-border gap-1">
          {(['overview', 'book'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              id={`tab-${t}`}
              role="tab"
              aria-selected={tab === t}
              className={`flex-1 h-10 inline-flex items-center justify-center gap-2 rounded-lg font-display text-xs sm:text-sm font-medium cursor-pointer transition-[color,background-color] duration-150 ${
                tab === t
                  ? 'bg-elevated text-text-primary border border-border'
                  : 'bg-transparent text-text-secondary hover:text-text-primary border border-transparent'
              }`}
            >
              {t === 'overview' ? (
                <>
                  <CalendarIcon className="w-4 h-4" />
                  <span>Overview</span>
                </>
              ) : (
                <>
                  <ClockIcon className="w-4 h-4" />
                  <span>Book timings</span>
                </>
              )}
            </button>
          ))}
        </div>

        {/* ── OVERVIEW TAB ── */}
        {tab === 'overview' && (
          <div className="space-y-6 pt-2">
            {(turf.description || turf.tagline) && (
              <p className="text-sm text-text-secondary leading-relaxed">
                {turf.description ?? turf.tagline}
              </p>
            )}

            {/* Turf Details */}
            <div className="space-y-3">
              <h2 className="text-sm font-medium text-text-secondary font-display">Arena details</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {[
                  { label: 'Format', value: turf.size },
                  { label: 'Dimensions', value: turf.dimensions ?? '—' },
                  { label: 'Capacity', value: turf.capacity ?? '—' },
                  { label: 'Surface', value: turf.surface },
                  { label: 'Opens', value: operatingHours.open },
                  { label: 'Closes', value: operatingHours.close },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-card border border-border rounded-xl py-3.5 px-4">
                    <div className="text-xs text-text-muted mb-1">
                      {label}
                    </div>
                    <div className="text-sm font-medium text-text-primary font-display tabular-nums">{value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Amenities */}
            {turf.amenities.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-medium text-text-primary font-display">Facilities</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {turf.amenities.map((a) => (
                    <div
                      key={a.label}
                      className="flex items-center gap-2.5 bg-card border border-border rounded-xl py-3 px-3.5 text-xs text-text-secondary"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-purple shrink-0" aria-hidden="true" />
                      <span className="text-sm leading-none shrink-0" aria-hidden="true">
                        {getFacilityEmoji(a.label, a.icon)}
                      </span>
                      <span>{a.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Map Link */}
            {turf.mapUrl && (
              <div className="space-y-3">
                <h2 className="text-sm font-medium text-text-primary font-display">Location</h2>
                <a
                  href={turf.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 bg-card border border-border rounded-xl py-3.5 px-4 no-underline text-text-secondary text-sm transition-colors duration-150 w-full hover:border-white/20"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MapPinIcon className="w-4 h-4 text-text-muted shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-text-primary truncate">{turf.location}</div>
                      <div className="text-xs text-text-secondary mt-0.5">Open in Google Maps</div>
                    </div>
                  </div>
                  <ArrowRightIcon className="w-4 h-4 text-text-muted shrink-0" />
                </a>
              </div>
            )}

            {/* Other Pitches & Sports at This Venue */}
            {siblingTurfs.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-medium text-text-primary font-display">
                      Other pitches &amp; sports at this venue
                    </h2>
                    <p className="text-xs text-text-muted mt-0.5">
                      Same location, separate pitch schedules and bookings
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-text-secondary bg-surface border border-border px-2 py-0.5 rounded-md shrink-0">
                    +{siblingTurfs.length} more
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {siblingTurfs.map((pitch) => (
                    <Link
                      key={pitch.id}
                      href={`/turfs/${encodeURIComponent(pitch.slug || pitch.id)}?tab=${tab}`}
                      className="group flex items-center justify-between gap-3 bg-card border border-border rounded-xl p-3.5 no-underline transition-colors hover:border-accent/50"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="font-display text-sm font-medium text-text-primary truncate group-hover:text-accent transition-colors">
                          {pitch.name}
                        </div>
                        <div className="text-xs text-text-secondary truncate">
                          {pitch.size} · {pitch.surface}
                        </div>
                        {pitch.sports.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {pitch.sports.slice(0, 4).map((sport) => (
                              <span
                                key={sport}
                                className="inline-flex items-center bg-surface text-text-secondary border border-border rounded px-1.5 py-0.5 text-[11px]"
                              >
                                {sport}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <div className="font-mono text-sm font-medium text-text-primary tabular-nums">
                          {formatCurrency(pitch.pricePerHour)}
                          <span className="text-[11px] text-text-muted font-sans">/hr</span>
                        </div>
                        <div className="inline-flex items-center gap-1 text-[11px] font-medium text-accent">
                          <span>View</span>
                          <ArrowRightIcon className="w-3 h-3" />
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex sm:flex-row gap-3">
              <button
                type="button"
                className="flex-1 inline-flex items-center justify-center gap-2 bg-accent text-[#111312] font-display font-semibold text-sm h-11 px-6 rounded-lg border-none cursor-pointer transition-colors duration-150 hover:bg-[#FF6E73]"
                onClick={() => setTab('book')}
                id="go-to-book-tab"
              >
                <ClockIcon className="w-4 h-4" />
                Check slots &amp; book
              </button>
              <button
                onClick={handleShareTurf}
                type="button"
                className="inline-flex items-center justify-center gap-2 bg-elevated border border-border text-text-primary font-medium text-sm h-11 px-5 rounded-lg cursor-pointer transition-colors hover:border-white/20 shrink-0"
              >
                <ShareIcon className="w-4 h-4 text-text-secondary" />
                <span>Share</span>
              </button>
            </div>
          </div>
        )}

        {/* ── BOOK TAB ── */}
        {tab === 'book' && (
          <div className="pt-2 space-y-4">
            <div className="bg-card border border-warning/30 rounded-xl px-4 py-3 flex items-start gap-3">
              <span className="text-base leading-none mt-0.5 shrink-0" aria-hidden="true">💡</span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-warning">
                  {turf.nightChargeNotice?.trim()
                    ? 'Night / Floodlight Charge Notice'
                    : 'Night-time light usage note'}
                </p>
                <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">
                  {turf.nightChargeNotice?.trim()
                    ? turf.nightChargeNotice.trim()
                    : 'Night-time light usage charges may be taken by the arena owner for evening or night slots, payable directly at the venue if applicable.'}
                </p>
              </div>
            </div>

            <DateTimePicker
              turfId={turf.id}
              pricePerHour={turf.pricePerHour}
              courtCount={turf.courtCount ?? 1}
              operatingHours={operatingHours}
              bookedHoursByDate={bookedHoursByDate}
              bookedHoursByCourtDate={bookedHoursByCourtDate}
              onSelectionChange={(date, slots, courtNum) => {
                setSelectedDate(date);
                setSelectedSlots(slots);
                setSelectedCourt(courtNum);
              }}
              initialDate={selectedDate}
              initialSlots={selectedSlots}
              initialCourt={selectedCourt}
            />

            {siblingTurfs.length > 0 && (
              <div className="bg-card border border-border rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-medium text-text-primary">
                  Looking for another pitch or sport at this address?
                </div>
                <div className="flex flex-wrap gap-2">
                  {siblingTurfs.map((pitch) => (
                    <Link
                      key={pitch.id}
                      href={`/turfs/${encodeURIComponent(pitch.slug || pitch.id)}?tab=book`}
                      className="inline-flex items-center gap-2 bg-surface border border-border hover:border-accent/50 rounded-lg px-3 py-1.5 text-xs text-text-primary no-underline transition-colors"
                    >
                      <span className="font-medium">{pitch.name}</span>
                      <span className="text-text-muted">·</span>
                      <span className="text-text-secondary">
                        {pitch.sports.slice(0, 2).join(', ') || pitch.size}
                      </span>
                      <span className="font-mono text-accent">{formatCurrency(pitch.pricePerHour)}/hr</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ── Booking Bar ── */}
      {tab === 'book' && selectedSlots.length > 0 && (
        <div className="fixed bottom-[64px] left-0 right-0 bg-surface/95 backdrop-blur-md border-t border-border z-40">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs text-text-secondary">
                {selectedSlots.length} slot{selectedSlots.length > 1 ? 's' : ''} selected
              </div>
              <div className="font-mono text-lg font-medium text-text-primary tabular-nums">
                {formatCurrency(turf.pricePerHour * selectedSlots.length)}
              </div>
            </div>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 bg-accent text-[#111312] font-display font-semibold text-sm h-11 px-6 rounded-lg border-none cursor-pointer transition-colors duration-150 hover:bg-[#FF6E73]"
              onClick={() => setShowModal(true)}
              id="open-booking-modal"
            >
              Book now
              <ArrowRightIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ── Booking Modal ── */}
      {showModal && selectedSlots.length > 0 && (
        <BookingModal
          turf={turf}
          selectedDate={selectedDate}
          selectedSlots={selectedSlots}
          courtNumber={selectedCourt}
          courtCount={turf.courtCount ?? 1}
          onClose={() => setShowModal(false)}
        />
      )}

      <Navbar />
    </>
  );
}

export default function TurfDetailPage({ params }: PageProps) {
  const { id } = use(params);
  return (
    <Suspense fallback={<SkeletonDetail />}>
      <TurfDetailContent id={id} />
    </Suspense>
  );
}
