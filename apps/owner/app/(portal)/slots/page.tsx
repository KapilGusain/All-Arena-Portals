'use client';

import { useCallback, useEffect, useState } from 'react';
import { useOwnerAuth } from '@/lib/auth-context';
import Link from 'next/link';
import { getSocket } from '@/lib/socket';

function getNext14Days() {
  const days = [];
  const today = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const dateStr = d.toISOString().split('T')[0];
    days.push({
      dateStr,
      label: d.getDate().toString(),
      dayLabel: d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase(),
      isToday: i === 0,
    });
  }
  return days;
}

function formatHour(h: number) {
  const p = h < 12 ? 'AM' : 'PM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${p}`;
}

function formatDate(s: string) {
  return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

interface TurfInfo {
  id: string;
  openHour: number;
  closeHour: number;
  pricePerHour: number;
  name: string;
}

export default function SlotsPage() {
  const { owner } = useOwnerAuth();
  const ownerId = owner?.id;
  const [turfInfo, setTurfInfo] = useState<TurfInfo | null>(null);
  const [turfLoading, setTurfLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState(getNext14Days()[0].dateStr);
  const [bookedHours, setBookedHours] = useState<number[]>([]);
  const [blockedHours, setBlockedHours] = useState<number[]>([]);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const days = getNext14Days();

  // Load turf info from DB (to get openHour, closeHour, pricePerHour, id)
  // Dep: ownerId (stable string) — NOT the full owner object
  useEffect(() => {
    if (!ownerId) return;
    setTurfLoading(true);
    fetch(`/api/turf?ownerId=${ownerId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.turf) {
          setTurfInfo({
            id: d.turf.id,
            openHour: d.turf.openHour,
            closeHour: d.turf.closeHour,
            pricePerHour: d.turf.pricePerHour,
            name: d.turf.name,
          });
        }
      })
      .catch(console.error)
      .finally(() => setTurfLoading(false));
  }, [ownerId]);

  const [realtimeToast, setRealtimeToast] = useState<string | null>(null);

  const fetchSlots = useCallback(async () => {
    if (!turfInfo) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/slots?turfId=${turfInfo.id}&date=${selectedDate}`);
      const data = await res.json();
      setBookedHours(data.bookedHours ?? []);
      setBlockedHours(data.blockedHours ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, turfInfo]);

  useEffect(() => { fetchSlots(); }, [fetchSlots]);

  // Realtime Socket Listener for slot updates
  useEffect(() => {
    if (!turfInfo?.id) return;
    const socket = getSocket();
    socket.emit('join_turf_room', turfInfo.id);

    const handleSlotUpdated = (data: any) => {
      console.log('⚡ [Owner Slots Socket] Slot update received:', data);
      if (data.turfId === turfInfo.id && data.date === selectedDate) {
        if (Array.isArray(data.payload?.bookedHours)) {
          setBookedHours(data.payload.bookedHours);
        } else {
          fetchSlots();
        }
        setRealtimeToast('⚡ Slot availability updated in real-time');
        setTimeout(() => setRealtimeToast(null), 4000);
      }
    };

    socket.on('slot_updated', handleSlotUpdated);

    return () => {
      socket.off('slot_updated', handleSlotUpdated);
      socket.emit('leave_turf_room', turfInfo.id);
    };
  }, [turfInfo?.id, selectedDate, fetchSlots]);

  if (!owner) return null;

  // No turf state
  if (!turfLoading && !turfInfo) {
    return (
      <div className="p-4 md:p-6 max-w-3xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="text-6xl mb-4">🗓️</div>
        <h1 className="font-display text-2xl font-extrabold text-text-primary mb-2">No Turf Found</h1>
        <p className="text-text-secondary text-sm mb-6">Set up your turf first to manage slots.</p>
        <Link
          href="/setup-turf"
          className="px-6 py-3 bg-accent text-black font-bold rounded-xl hover:bg-[#1aff88] transition-colors no-underline"
        >
          Set Up My Turf →
        </Link>
      </div>
    );
  }

  if (turfLoading) {
    return (
      <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
        <div className="skeleton h-10 w-48 rounded-xl" />
        <div className="skeleton h-20 w-full rounded-xl" />
        <div className="skeleton h-64 w-full rounded-xl" />
      </div>
    );
  }

  const OPEN_HOUR = turfInfo!.openHour;
  const CLOSE_HOUR = turfInfo!.closeHour;
  const PRICE_PER_HOUR = turfInfo!.pricePerHour;
  const TURF_ID = turfInfo!.id;

  const hours = Array.from({ length: CLOSE_HOUR - OPEN_HOUR }, (_, i) => OPEN_HOUR + i);
  const availableCount = hours.filter((h) => !bookedHours.includes(h) && !blockedHours.includes(h)).length;

  const toggleBlock = async (hour: number) => {
    if (bookedHours.includes(hour)) return;
    const isBlocked = blockedHours.includes(hour);
    setActionLoading(hour);
    try {
      await fetch('/api/slots', {
        method: isBlocked ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turfId: TURF_ID, date: selectedDate, hour, ownerId: owner.id }),
      });
      setBlockedHours((prev) =>
        isBlocked ? prev.filter((h) => h !== hour) : [...prev, hour]
      );
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const blockAll = async () => {
    const toBlock = hours.filter((h) => !bookedHours.includes(h) && !blockedHours.includes(h));
    for (const hour of toBlock) {
      await fetch('/api/slots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turfId: TURF_ID, date: selectedDate, hour, ownerId: owner.id }),
      });
    }
    setBlockedHours((prev) => [...new Set([...prev, ...toBlock])]);
  };

  const unblockAll = async () => {
    await fetch('/api/slots', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turfId: TURF_ID, date: selectedDate, hour: null, ownerId: owner.id }),
    });
    fetchSlots();
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto relative">
      {/* Realtime Toast Banner */}
      {realtimeToast && (
        <div className="fixed top-4 right-4 z-50 bg-accent text-black font-extrabold text-sm py-3 px-5 rounded-2xl shadow-[0_8px_30px_rgba(0,230,118,0.4)] border border-white/20 animate-bounce flex items-center gap-2">
          <span>⚡</span>
          <span>{realtimeToast}</span>
        </div>
      )}

      <div className="mb-6 animate-fade-in-up">
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-text-primary">Slot Management</h1>
        <div className="text-sm text-text-secondary mt-1">
          {turfInfo!.name} · Block or unblock time slots
        </div>
      </div>

      {/* Date Picker */}
      <div className="mb-5 animate-fade-in-up delay-1">
        <div className="text-xs font-bold text-text-muted uppercase tracking-wider mb-3">Select Date</div>
        <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {days.map((day) => {
            const isActive = selectedDate === day.dateStr;
            return (
              <button
                key={day.dateStr}
                onClick={() => setSelectedDate(day.dateStr)}
                className={`shrink-0 flex flex-col items-center justify-center w-13 h-17 rounded-xl border-2 transition-all duration-200 gap-0.5 px-3 py-2 ${
                  isActive
                    ? 'bg-accent border-accent text-black shadow-[0_4px_16px_rgba(0,230,118,0.3)]'
                    : 'bg-elevated border-border text-text-primary hover:border-accent'
                }`}
              >
                <span className={`text-[10px] font-bold tracking-wider ${isActive ? 'text-black/70' : 'text-text-muted'}`}>{day.dayLabel}</span>
                <span className={`font-display text-[20px] font-extrabold leading-none ${isActive ? 'text-black' : 'text-text-primary'}`}>{day.label}</span>
                {day.isToday && <span className={`text-[9px] font-bold ${isActive ? 'text-black/70' : 'text-accent'}`}>TODAY</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary Chips */}
      <div className="flex gap-2 mb-4 flex-wrap animate-fade-in-up delay-2">
        <div className="flex items-center gap-1.5 bg-accent-subtle border border-border-accent text-accent px-3 py-1.5 rounded-full text-xs font-semibold">
          <div className="w-2 h-2 rounded-sm bg-accent" /> {availableCount} Available
        </div>
        <div className="flex items-center gap-1.5 bg-danger-subtle border border-[rgba(255,82,82,0.2)] text-danger px-3 py-1.5 rounded-full text-xs font-semibold">
          <div className="w-2 h-2 rounded-sm bg-danger" /> {bookedHours.length} Booked
        </div>
        <div className="flex items-center gap-1.5 bg-[rgba(255,215,64,0.08)] border border-[rgba(255,215,64,0.2)] text-warning px-3 py-1.5 rounded-full text-xs font-semibold">
          <div className="w-2 h-2 rounded-sm bg-warning" /> {blockedHours.length} Blocked
        </div>
      </div>

      {/* Bulk Actions */}
      <div className="flex gap-2 mb-4 animate-fade-in-up delay-2">
        <button
          onClick={blockAll}
          className="flex-1 py-2 px-3 rounded-lg bg-[rgba(255,215,64,0.08)] border border-[rgba(255,215,64,0.2)] text-warning text-xs font-bold hover:bg-[rgba(255,215,64,0.15)] transition-colors"
        >
          🔒 Block All Available
        </button>
        <button
          onClick={unblockAll}
          className="flex-1 py-2 px-3 rounded-lg bg-accent-subtle border border-border-accent text-accent text-xs font-bold hover:bg-[rgba(0,230,118,0.15)] transition-colors"
        >
          🔓 Unblock All
        </button>
      </div>

      {/* Slot Grid */}
      <div className="animate-fade-in-up delay-3">
        <div className="text-xs font-bold text-text-muted uppercase tracking-wider mb-3">
          {formatDate(selectedDate)} · Tap to block/unblock
        </div>
        <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
          {hours.map((hour) => {
            const isBooked = bookedHours.includes(hour);
            const isBlocked = blockedHours.includes(hour);
            const isBusy = actionLoading === hour;

            return (
              <button
                key={hour}
                onClick={() => toggleBlock(hour)}
                disabled={isBooked || loading || isBusy}
                className={`relative flex flex-col items-center justify-center py-3 px-2 rounded-xl border-[1.5px] transition-all duration-200 min-h-[72px] gap-1 ${
                  isBooked
                    ? 'bg-danger-subtle border-[rgba(255,82,82,0.3)] cursor-not-allowed opacity-70'
                    : isBlocked
                    ? 'bg-[rgba(255,215,64,0.06)] border-[rgba(255,215,64,0.3)] cursor-pointer hover:opacity-80'
                    : 'bg-elevated border-border cursor-pointer hover:border-accent hover:bg-accent-subtle'
                }`}
              >
                {isBusy ? (
                  <span className="inline-block w-5 h-5 border-2 border-accent/30 border-t-accent rounded-full animate-[spin_0.7s_linear_infinite]" />
                ) : (
                  <>
                    <span className={`font-display text-[13px] font-bold leading-tight ${isBooked ? 'text-danger' : isBlocked ? 'text-warning' : 'text-text-primary'}`}>
                      {formatHour(hour)}
                    </span>
                    <span className={`text-[9px] font-semibold tracking-wide uppercase ${isBooked ? 'text-danger' : isBlocked ? 'text-warning' : 'text-text-muted'}`}>
                      {isBooked ? '🔴 Booked' : isBlocked ? '🔒 Blocked' : '✅ Open'}
                    </span>
                    {!isBooked && !isBlocked && (
                      <span className="text-[10px] text-accent-dim font-semibold">₹{PRICE_PER_HOUR.toLocaleString('en-IN')}</span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
