'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useOwnerAuth } from '@/lib/auth-context';
import { getSocket } from '@/lib/socket';
import { ArrowRightIcon, LockIcon } from '@/components/Icons';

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
      dayLabel: d.toLocaleDateString('en-IN', { weekday: 'short' }),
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
  courtCount: number;
  name: string;
}

export default function SlotsPage() {
  const { owner, resolvedTurfId } = useOwnerAuth();
  const ownerId = owner?.id;
  const [turfInfo, setTurfInfo] = useState<TurfInfo | null>(null);
  const [turfLoading, setTurfLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState(getNext14Days()[0].dateStr);
  const [selectedCourt, setSelectedCourt] = useState(1);
  const [bookedHours, setBookedHours] = useState<number[]>([]);
  const [blockedHours, setBlockedHours] = useState<number[]>([]);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [bulkAction, setBulkAction] = useState<'blocking' | 'unblocking' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const activeSelectionRef = useRef({ turfId: resolvedTurfId, date: selectedDate, court: selectedCourt });
  useEffect(() => {
    activeSelectionRef.current = { turfId: resolvedTurfId, date: selectedDate, court: selectedCourt };
  }, [resolvedTurfId, selectedDate, selectedCourt]);

  const days = getNext14Days();

  // Load selected turf info from DB (with AbortController to avoid stale updates on rapid switch)
  useEffect(() => {
    if (!ownerId || !resolvedTurfId) {
      setTurfInfo(null);
      setTurfLoading(false);
      return;
    }
    const controller = new AbortController();
    setTurfLoading(true);
    setSelectedCourt(1);
    setBookedHours([]);
    setBlockedHours([]);
    fetch(`/api/turf?turfId=${encodeURIComponent(resolvedTurfId)}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        if (controller.signal.aborted) return;
        if (d.turf) {
          setTurfInfo({
            id: d.turf.id,
            openHour: d.turf.openHour,
            closeHour: d.turf.closeHour,
            pricePerHour: d.turf.pricePerHour,
            courtCount: d.turf.courtCount ?? 1,
            name: d.turf.name,
          });
        } else {
          setTurfInfo(null);
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') console.error(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setTurfLoading(false);
      });
    return () => controller.abort();
  }, [ownerId, resolvedTurfId]);

  const [realtimeToast, setRealtimeToast] = useState<string | null>(null);

  const fetchSlots = useCallback(async (signal?: AbortSignal) => {
    if (!turfInfo) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/slots?turfId=${turfInfo.id}&date=${selectedDate}&courtNumber=${selectedCourt}`,
        { signal }
      );
      const data = await res.json();
      if (signal?.aborted) return;
      setBookedHours(data.bookedHours ?? []);
      setBlockedHours(data.blockedHours ?? []);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      console.error(err);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [selectedDate, selectedCourt, turfInfo]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchSlots(controller.signal);
    return () => controller.abort();
  }, [fetchSlots]);

  // Realtime Socket Listener for slot updates
  useEffect(() => {
    if (!turfInfo?.id) return;
    const socket = getSocket();
    socket.emit('join_turf_room', turfInfo.id);

    const handleSlotUpdated = (data: any) => {
      console.log('⚡ [Owner Slots Socket] Slot update received:', data);
      const eventCourt = data.payload?.courtNumber ?? data.courtNumber ?? 1;
      if (data.turfId === turfInfo.id && data.date === selectedDate && eventCourt === selectedCourt) {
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
  }, [turfInfo?.id, selectedDate, selectedCourt, fetchSlots]);

  if (!owner) return null;

  // No turf state
  if (!turfLoading && !turfInfo) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center space-y-3">
        <h1 className="font-display text-2xl font-medium text-text-primary">No arena found</h1>
        <p className="text-text-secondary text-sm max-w-sm">
          Set up your arena first to manage hourly slots.
        </p>
        <Link
          href="/setup-turf"
          className="inline-flex items-center gap-2 h-10 px-4 bg-accent text-[#111312] font-display font-semibold text-xs rounded-lg hover:bg-[#FF6E73] no-underline"
        >
          <span>Set up arena</span>
          <ArrowRightIcon className="w-3.5 h-3.5" />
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
    if (bookedHours.includes(hour) || bulkAction !== null) return;
    const isBlocked = blockedHours.includes(hour);
    const previousBlocked = blockedHours;
    setActionError(null);
    setActionLoading(hour);
    // Optimistic update
    setBlockedHours((prev) =>
      isBlocked ? prev.filter((h) => h !== hour) : [...new Set([...prev, hour])]
    );
    try {
      const res = await fetch('/api/slots', {
        method: isBlocked ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turfId: TURF_ID,
          date: selectedDate,
          courtNumber: selectedCourt,
          hour,
          ownerId: owner.id,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update slot');
      }
    } catch (err: unknown) {
      setBlockedHours(previousBlocked);
      setActionError(err instanceof Error ? err.message : 'Failed to update slot');
    } finally {
      setActionLoading(null);
    }
  };

  const blockAll = async () => {
    if (bulkAction !== null) return;
    const toBlock = hours.filter((h) => !bookedHours.includes(h) && !blockedHours.includes(h));
    if (toBlock.length === 0) return;

    const previousBlocked = blockedHours;
    setActionError(null);
    setBulkAction('blocking');
    // Optimistic update
    setBlockedHours((prev) => [...new Set([...prev, ...toBlock])]);

    try {
      const res = await fetch('/api/slots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turfId: TURF_ID,
          date: selectedDate,
          courtNumber: selectedCourt,
          hours: toBlock,
          ownerId: owner.id,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to block all slots');
      }
    } catch (err: unknown) {
      if (
        activeSelectionRef.current.turfId === TURF_ID &&
        activeSelectionRef.current.date === selectedDate &&
        activeSelectionRef.current.court === selectedCourt
      ) {
        setBlockedHours(previousBlocked);
        setActionError(err instanceof Error ? err.message : 'Failed to block all slots');
      }
    } finally {
      setBulkAction(null);
    }
  };

  const unblockAll = async () => {
    if (bulkAction !== null || blockedHours.length === 0) return;
    const previousBlocked = blockedHours;
    setActionError(null);
    setBulkAction('unblocking');
    // Optimistic update
    setBlockedHours([]);

    try {
      const res = await fetch('/api/slots', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turfId: TURF_ID,
          date: selectedDate,
          courtNumber: selectedCourt,
          hour: null,
          ownerId: owner.id,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to unblock all slots');
      }
    } catch (err: unknown) {
      if (
        activeSelectionRef.current.turfId === TURF_ID &&
        activeSelectionRef.current.date === selectedDate &&
        activeSelectionRef.current.court === selectedCourt
      ) {
        setBlockedHours(previousBlocked);
        setActionError(err instanceof Error ? err.message : 'Failed to unblock all slots');
      }
    } finally {
      setBulkAction(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 relative">
      {realtimeToast && (
        <div className="fixed top-4 right-4 z-50 bg-elevated text-text-primary font-medium text-xs py-2.5 px-4 rounded-lg border border-border flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-purple" aria-hidden="true" />
          <span>{realtimeToast}</span>
        </div>
      )}

      <div className="pb-4 border-b border-border">
        <h1 className="font-display text-2xl md:text-3xl font-medium text-text-primary">
          Slot management
        </h1>
        <p className="text-xs text-text-secondary mt-1">
          {turfInfo!.name} · Block or unblock hourly slots
        </p>
      </div>

      {/* Date Picker */}
      <div className="space-y-3">
        <div className="text-xs font-medium text-text-secondary">Select date</div>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
          {days.map((day) => {
            const isActive = selectedDate === day.dateStr;
            return (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => setSelectedDate(day.dateStr)}
                className={`shrink-0 flex flex-col items-center justify-center w-14 h-18 rounded-xl border transition-[color,background-color,border-color] duration-150 gap-1 px-2 cursor-pointer ${
                  isActive
                    ? 'bg-accent-subtle border-accent text-text-primary'
                    : 'bg-surface border-border text-text-secondary hover:border-white/20 hover:text-text-primary'
                }`}
              >
                <span className="text-[10px] font-medium text-text-muted">{day.dayLabel}</span>
                <span className={`font-mono text-lg font-medium leading-none tabular-nums ${isActive ? 'text-accent' : 'text-text-primary'}`}>
                  {day.label}
                </span>
                {day.isToday && (
                  <span className="text-[9px] font-medium text-text-secondary">Today</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Court Picker (when arena has multiple courts) */}
      {(turfInfo?.courtCount ?? 1) > 1 && (
        <div className="space-y-2.5">
          <div className="text-xs font-medium text-text-secondary">Select court</div>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: turfInfo!.courtCount }, (_, idx) => idx + 1).map((courtNum) => {
              const isSelected = selectedCourt === courtNum;
              return (
                <button
                  key={courtNum}
                  type="button"
                  disabled={bulkAction !== null}
                  onClick={() => {
                    setSelectedCourt(courtNum);
                    setBookedHours([]);
                    setBlockedHours([]);
                  }}
                  className={`h-9 px-3.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                    isSelected
                      ? 'bg-accent-subtle border-accent text-text-primary'
                      : 'bg-surface border-border text-text-secondary hover:text-text-primary hover:border-white/20'
                  }`}
                >
                  Court {String(courtNum).padStart(2, '0')}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Summary & Bulk Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1.5 bg-purple-subtle border border-purple/30 text-purple px-3 py-1.5 rounded-md text-xs font-medium tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-purple" aria-hidden="true" />
            {availableCount} available
          </div>
          <div className="inline-flex items-center gap-1.5 bg-danger-subtle border border-danger/30 text-danger px-3 py-1.5 rounded-md text-xs font-medium tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-danger" aria-hidden="true" />
            {bookedHours.length} booked
          </div>
          <div className="inline-flex items-center gap-1.5 bg-surface border border-border text-warning px-3 py-1.5 rounded-md text-xs font-medium tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-warning" aria-hidden="true" />
            {blockedHours.length} blocked
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={blockAll}
            disabled={bulkAction !== null || loading || availableCount === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-surface border border-border text-text-primary hover:text-text-primary hover:border-white/30 text-xs font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <LockIcon className="w-3.5 h-3.5" />
            <span>{bulkAction === 'blocking' ? 'Blocking all…' : 'Block all available'}</span>
          </button>
          <button
            type="button"
            onClick={unblockAll}
            disabled={bulkAction !== null || loading || blockedHours.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-elevated border border-border text-text-primary hover:border-white/20 text-xs font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {bulkAction === 'unblocking' ? 'Unblocking all…' : 'Unblock all'}
          </button>
        </div>
      </div>

      {/* Bulk Action Note / Error */}
      {bulkAction && (
        <div className="flex items-center gap-2.5 bg-surface border border-border rounded-xl px-4 py-2.5 text-xs text-text-secondary">
          <span className="inline-block w-3.5 h-3.5 border-2 border-accent/30 border-t-accent rounded-full animate-[spin_0.7s_linear_infinite] shrink-0" />
          <span>
            {bulkAction === 'blocking'
              ? 'Blocking all available slots… This may take a moment to sync with live availability.'
              : 'Unblocking all slots… This may take a moment to sync with live availability.'}
          </span>
        </div>
      )}
      {actionError && (
        <div className="bg-danger-subtle border border-danger/30 rounded-xl px-4 py-2.5 text-xs text-danger">
          {actionError}
        </div>
      )}

      {/* Slot Grid */}
      <div className="space-y-3">
        <div className="text-xs font-medium text-text-secondary">
          {formatDate(selectedDate)} · Click a slot to block or unblock
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {hours.map((hour) => {
            const isBooked = bookedHours.includes(hour);
            const isBlocked = blockedHours.includes(hour);
            const isBusy = actionLoading === hour;

            return (
              <button
                key={hour}
                type="button"
                onClick={() => toggleBlock(hour)}
                disabled={isBooked || loading || isBusy || bulkAction !== null}
                className={`relative flex flex-col items-center justify-center py-3 px-2.5 rounded-xl border transition-[color,background-color,border-color] duration-150 min-h-20 gap-1 ${
                  isBooked
                    ? 'bg-danger-subtle border-danger/30 cursor-not-allowed opacity-75'
                    : isBlocked
                    ? 'bg-surface border-warning/40 cursor-pointer hover:border-warning'
                    : 'bg-card border-border cursor-pointer hover:border-white/20 hover:bg-elevated/60'
                }`}
              >
                {isBusy ? (
                  <span className="inline-block w-4 h-4 border-2 border-accent/40 border-t-accent rounded-full animate-[spin_0.7s_linear_infinite]" />
                ) : (
                  <>
                    <span
                      className={`font-mono text-xs font-medium tabular-nums ${
                        isBooked ? 'text-danger line-through' : isBlocked ? 'text-warning' : 'text-text-primary'
                      }`}
                    >
                      {formatHour(hour)} – {formatHour(hour + 1)}
                    </span>
                    <span
                      className={`text-[11px] ${
                        isBooked ? 'text-danger' : isBlocked ? 'text-warning' : 'text-purple'
                      }`}
                    >
                      {isBooked ? 'Booked' : isBlocked ? 'Blocked' : 'Open'}
                    </span>
                    {!isBooked && !isBlocked && (
                      <span className="font-mono text-[11px] text-text-secondary tabular-nums">
                        ₹{PRICE_PER_HOUR.toLocaleString('en-IN')}
                      </span>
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
