'use client';

import { use, useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Navbar from '@/components/ui/Navbar';
import TurfImageGallery from '@/components/ui/TurfImageGallery';
import DateTimePicker from '@/components/ui/DateTimePicker';
import BookingModal from '@/components/ui/BookingModal';
import { formatCurrency, getNext14Days, slugify } from '@/lib/utils';
import { TbPlayFootball } from 'react-icons/tb';
import { RxDimensions } from 'react-icons/rx';
import { FaPeopleLine } from 'react-icons/fa6';
import { FaMapMarkedAlt, FaShareAlt, FaMapMarkerAlt } from 'react-icons/fa';
import { faCalendarPlus } from '@fortawesome/free-solid-svg-icons/faCalendarPlus';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCalendarCheck } from '@fortawesome/free-solid-svg-icons/faCalendarCheck';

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
}

const SPORT_ICONS: Record<string, string> = {
  Football: '⚽',
  Cricket: '🏏',
  Hockey: '🏑',
  Volleyball: '🏐',
  Badminton: '🏸',
  Futsal: '🏟️',
  Rugby: '🏉',
  Kabaddi: '🤼',
};

function SkeletonDetail() {
  return (
    <div className="animate-pulse">
      <div className="h-60 bg-elevated" />
      <div className="p-4 space-y-3">
        <div className="h-6 bg-border/50 rounded w-3/4" />
        <div className="h-4 bg-border/30 rounded w-1/2" />
        <div className="h-4 bg-border/30 rounded w-1/3" />
      </div>
    </div>
  );
}

export default function TurfDetailPage({ params }: PageProps) {
  const { id } = use(params);

  const [turf, setTurf] = useState<TurfFromDB | null>(null);
  const [loading, setLoading] = useState(true);
  const days = getNext14Days();
  const [selectedDate, setSelectedDate] = useState(days[0].dateStr);
  const [selectedSlots, setSelectedSlots] = useState<number[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [tab, setTab] = useState<'overview' | 'book'>('overview');
  const [bookedHoursByDate, setBookedHoursByDate] = useState<Record<string, number[]>>({});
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
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          await navigator.clipboard.writeText(shareUrl);
          setShareToast('Link copied to clipboard! 📋');
          setTimeout(() => setShareToast(null), 3000);
        }
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setShareToast('Link copied to clipboard! 📋');
      setTimeout(() => setShareToast(null), 3000);
    }
  };

  // Fetch turf from DB
  useEffect(() => {
    fetch(`/api/turfs/${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.turf) {
          setTurf(d.turf);
          // If URL was opened using CUID or non-canonical format, cleanly update address bar to slug
          const cleanSlug = d.turf.slug || slugify(d.turf.name);
          if (cleanSlug && typeof window !== 'undefined' && decodeURIComponent(id) !== cleanSlug) {
            window.history.replaceState(null, '', `/turfs/${cleanSlug}`);
          }
        } else {
          notFound();
        }
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
        notFound();
      });
  }, [id]);

  const fetchBookedHours = useCallback(
    async (date: string) => {
      const targetId = turf?.id || id;
      if (!targetId) return;
      try {
        const res = await fetch(`/api/bookings?turfId=${encodeURIComponent(targetId)}&date=${date}`);
        if (!res.ok) return;
        const data = await res.json();
        setBookedHoursByDate((prev) => ({ ...prev, [date]: data.bookedHours ?? [] }));
      } catch {
        // Silent fallback
      }
    },
    [turf?.id, id]
  );

  useEffect(() => {
    const targetId = turf?.id || id;
    if (!targetId) return;
    const datesToFetch = days.slice(0, 7).map((d) => d.dateStr);
    fetch(`/api/bookings/availability?turfId=${encodeURIComponent(targetId)}&dates=${datesToFetch.join(',')}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.availability) {
          setBookedHoursByDate((prev) => ({ ...prev, ...data.availability }));
        }
      })
      .catch(() => {});
  }, [turf?.id, id]);

  useEffect(() => {
    fetchBookedHours(selectedDate);
  }, [selectedDate, fetchBookedHours]);

  // Realtime Socket Listener for slot updates
  useEffect(() => {
    const targetId = turf?.id || id;
    if (!targetId) return;
    const socket = getSocket();
    socket.emit('join_turf_room', targetId);

    const handleSlotUpdated = (data: { turfId: string; date: string; payload?: { bookedHours?: number[] } | unknown }) => {
      if (data.turfId === targetId || (turf && data.turfId === turf.id)) {
        const updatedDate = data.date;
        const updatedHours = (data.payload as any)?.bookedHours ?? (data as any)?.bookedHours;

        if (Array.isArray(updatedHours)) {
          setBookedHoursByDate((prev) => ({ ...prev, [updatedDate]: updatedHours }));
        } else {
          fetchBookedHours(updatedDate);
        }

        // Show toast banner
        setRealtimeNotice('⚡ Realtime Update: Slot availability updated!');
        setTimeout(() => setRealtimeNotice(null), 4000);

        // Deselect if user had selected a newly booked slot
        if (updatedDate === selectedDate && Array.isArray(updatedHours)) {
          setSelectedSlots((prevSelected) => {
            const validSlots = prevSelected.filter((h) => !updatedHours.includes(h));
            if (validSlots.length !== prevSelected.length) {
              setRealtimeNotice('⚠️ A slot you selected was just booked by someone else!');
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
        <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.9)] backdrop-blur-md border-b border-border py-3 px-4 flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center justify-center w-9.5 h-9.5 bg-elevated border border-border rounded-md no-underline text-lg shrink-0"
          >
            ←
          </Link>
          <div className="flex-1 h-5 bg-border/40 rounded animate-pulse" />
        </header>
        <main className="pb-24">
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
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-accent text-black font-semibold text-xs py-2 px-4 rounded-full shadow-lg border border-white/20 animate-bounce">
          {realtimeNotice}
        </div>
      )}
      {/* Share Toast Notice */}
      {shareToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-accent text-black font-bold text-xs py-2 px-4 rounded-full shadow-xl border border-white/20 animate-fade-in flex items-center gap-1.5">
          <span>{shareToast}</span>
        </div>
      )}
      <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.9)] backdrop-blur-md border-b border-border py-3 px-4 flex items-center gap-3">
        <Link
          href="/"
          aria-label="Back to home"
          className="flex items-center justify-center w-9.5 h-9.5 bg-elevated border border-border rounded-md no-underline text-lg shrink-0 transition-colors hover:border-accent"
        >
          ←
        </Link>
        <div className="flex-1 overflow-hidden">
          <div className="font-display text-gray-200 font-bold whitespace-nowrap overflow-hidden text-ellipsis">
            {turf.name}
          </div>
          <div className="text-[11px] text-text-muted">{turf.location}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleShareTurf}
            aria-label="Share arena link"
            title="Share this arena"
            className="flex items-center justify-center w-9.5 h-9.5 bg-elevated border border-border rounded-md shrink-0 transition-colors hover:border-accent hover:text-accent cursor-pointer text-gray-300 text-lg"
          >
            <FaShareAlt />
          </button>
          {turf.mapUrl && (
            <a
              href={turf.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open in maps"
              className="flex items-center justify-center w-9.5 h-9.5 bg-elevated border border-border rounded-md shrink-0 transition-colors hover:border-accent text-gray-300 text-lg"
            >
              <FaMapMarkerAlt />
            </a>
          )}
        </div>
      </header>

      <main className={tab === 'book' ? 'pb-38.75' : 'pb-24'}>
        {/* ── Image Gallery ── */}
        <TurfImageGallery images={turf.images} turfName={turf.name} badge={turf.badge ?? undefined} />

        {/* ── Quick Info Row ── */}
        <div className="flex items-center justify-between pt-4 px-4 pb-0 gap-2">
          <div>
            <h1 className="font-display text-[22px] font-extrabold mb-1">{turf.name}</h1>
            <div className="flex items-center gap-1.5 text-[13px] text-text-muted">
              <span>📍</span>
              <span>{turf.location}</span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-display text-[22px] font-extrabold color-accent leading-none text-accent">
              {formatCurrency(turf.pricePerHour)}
            </div>
            <div className="text-[11px] text-text-muted">per hour</div>
          </div>
        </div>

        {/* Rating + Sports */}
        <div className="flex items-center gap-2.5 pt-2.5 px-4 pb-4 flex-wrap">
          {turf.sports.map((s) => (
            <span
              key={s}
              className="inline-flex items-center gap-1 bg-[rgba(124,77,255,0.1)] text-[#b388ff] border border-[rgba(124,77,255,0.2)] rounded-full py-1 px-3 text-[11px] font-semibold"
            >
              {SPORT_ICONS[s] ?? '🎯'} {s}
            </span>
          ))}
        </div>

        {/* ── Tab Switcher ── */}
        <div className="flex mx-4 mb-5 bg-elevated rounded-md p-1 border border-border">
          {(['overview', 'book'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              id={`tab-${t}`}
              role="tab"
              aria-selected={tab === t}
              className={`flex-1 p-2.5 border-none rounded-[calc(var(--radius-md)-2px)] font-display text-sm font-bold cursor-pointer transition-all duration-200 ${
                tab === t ? 'bg-accent text-black' : 'bg-transparent text-text-muted'
              }`}
            >
              {t === 'overview' ? (
                <><FontAwesomeIcon icon={faCalendarCheck} /> Overview</>
              ) : (
                <><FontAwesomeIcon icon={faCalendarPlus} className="text-xl" /> Book Now</>
              )}
            </button>
          ))}
        </div>

        {/* ── OVERVIEW TAB ── */}
        {tab === 'overview' && (
          <div className="animate-fade-in">
            <div className="px-4 pb-5">
              <p className="text-sm text-text-secondary leading-relaxed">
                {turf.description ?? turf.tagline}
              </p>
            </div>

            {/* Info Chips */}
            <div className="px-4 pb-5">
              <div className="mb-3 text-sm font-bold text-text-primary font-display">📐 Turf Details</div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-3">
                {[
                  { icon: <TbPlayFootball />, label: 'Format', value: turf.size },
                  { icon: <RxDimensions />, label: 'Dimensions', value: turf.dimensions ?? '—' },
                  { icon: <FaPeopleLine />, label: 'Capacity', value: turf.capacity ?? '—' },
                  { icon: '🌿', label: 'Surface', value: turf.surface },
                  { icon: '🕐', label: 'Opens', value: operatingHours.open },
                  { icon: '🕙', label: 'Closes', value: operatingHours.close },
                ].map(({ icon, label, value }) => (
                  <div key={label} className="bg-elevated border border-border rounded-md py-3 px-3.5">
                    <div className="text-2xl m-1 text-green-500">{icon}</div>
                    <div className="text-[10px] text-text-secondary uppercase tracking-[0.06em] mb-0.5">
                      {label}
                    </div>
                    <div className="text-sm font-semibold text-text-primary">{value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Amenities */}
            {turf.amenities.length > 0 && (
              <div className="px-4 pb-5">
                <div className="mb-3 text-sm font-bold text-text-primary font-display">◻️ Facilites</div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {turf.amenities.map((a) => (
                    <div
                      key={a.label}
                      className="flex items-center gap-2.5 bg-elevated border border-border rounded-md py-2.5 px-3 text-[13px] text-text-secondary"
                    >
                      <span className="text-[18px]">{a.icon}</span>
                      {a.label}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Map Link */}
            {turf.mapUrl && (
              <div className="px-4 pb-5">
                <div className="mb-3 text-sm font-bold text-text-primary font-display">📍 Location</div>
                <a
                  href={turf.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 bg-elevated border border-border rounded-md py-3 px-4 no-underline text-text-secondary text-[13px] font-medium transition-all duration-200 w-full hover:border-accent hover:text-accent"
                >
                  <span className="text-[20px] text-green-100"><FaMapMarkedAlt /></span>
                  <div>
                    <div className="font-semibold text-text-primary mb-0.5">{turf.location}</div>
                    <div className="text-xs text-accent">Open in Google Maps →</div>
                  </div>
                </a>
              </div>
            )}

            <div className="px-4 pb-5 flex flex-col sm:flex-row gap-2.5">
              <button
                className="flex-1 flex items-center justify-center gap-2 bg-accent text-black font-display font-bold text-[15px] py-3.5 px-6 rounded-full border-none cursor-pointer transition-all duration-200 ease-in-out shadow-[0_4px_20px_var(--color-accent-glow)] min-h-[52px] hover:bg-[#1aff88] hover:shadow-[0_6px_28px_rgba(0,230,118,0.45)] hover:-translate-y-px"
                onClick={() => setTab('book')}
                id="go-to-book-tab"
              >
                📅 Check Availability &amp; Book
              </button>
              <button
                onClick={handleShareTurf}
                type="button"
                className="flex items-center justify-center gap-2 bg-elevated border border-border text-text-primary font-display font-bold text-[14px] py-3 px-5 rounded-full cursor-pointer transition-all hover:border-accent hover:text-accent shrink-0 min-h-[52px]"
              >
                <span>📤</span> Share Arena
              </button>
            </div>
          </div>
        )}

        {/* ── BOOK TAB ── */}
        {tab === 'book' && (
          <div className="animate-fade-in">
            <DateTimePicker
              turfId={turf.id}
              pricePerHour={turf.pricePerHour}
              operatingHours={operatingHours}
              bookedHoursByDate={bookedHoursByDate}
              onSelectionChange={handleSelectionChange}
            />
          </div>
        )}
      </main>

      {/* ── Booking Bar ── */}
      {tab === 'book' && selectedSlots.length > 0 && (
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-5xl pt-3 px-4 pb-[max(12px,env(safe-area-inset-bottom))] bg-[rgba(22,27,34,0.95)] backdrop-blur-md border-t border-border z-50 animate-slide-up">
          <div className="flex items-center justify-between mb-16.5">
            <div>
              <div className="text-xs text-text-muted">
                {selectedSlots.length} slot{selectedSlots.length > 1 ? 's' : ''} selected
              </div>
              <div className="font-display text-[20px] font-extrabold text-accent">
                {formatCurrency(turf.pricePerHour * selectedSlots.length)}
              </div>
            </div>
            <button
              className="flex items-center justify-center gap-2 bg-accent text-black font-display font-bold text-[15px] py-3 px-6 rounded-full border-none cursor-pointer transition-all duration-200 ease-in-out shadow-[0_4px_20px_var(--color-accent-glow)] min-h-13 hover:bg-[#1aff88] hover:shadow-[0_6px_28px_rgba(0,230,118,0.45)] hover:-translate-y-px"
              onClick={() => setShowModal(true)}
              id="open-booking-modal"
            >
              Book Now →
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
          onClose={() => setShowModal(false)}
        />
      )}

      <Navbar />
    </>
  );
}
