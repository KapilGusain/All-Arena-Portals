'use client';

import { useCallback, useEffect, useState } from 'react';

const TURF_ID = 'turf-01'; // In production: from auth session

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

const OPEN_HOUR = 6;
const CLOSE_HOUR = 23;
const PRICE_PER_HOUR = 1200;

export default function SlotsPage() {
  const [selectedDate, setSelectedDate] = useState(getNext14Days()[0].dateStr);
  const [bookedHours, setBookedHours] = useState<number[]>([]);
  const [blockedHours, setBlockedHours] = useState<number[]>([]);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const days = getNext14Days();
  const hours = Array.from({ length: CLOSE_HOUR - OPEN_HOUR }, (_, i) => OPEN_HOUR + i);

  const fetchSlots = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/slots?turfId=${TURF_ID}&date=${selectedDate}`);
      const data = await res.json();
      setBookedHours(data.bookedHours ?? []);
      setBlockedHours(data.blockedHours ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => { fetchSlots(); }, [fetchSlots]);

  const toggleBlock = async (hour: number) => {
    if (bookedHours.includes(hour)) return;
    const isBlocked = blockedHours.includes(hour);
    setActionLoading(hour);

    try {
      await fetch('/api/slots', {
        method: isBlocked ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turfId: TURF_ID, date: selectedDate, hour }),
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
        body: JSON.stringify({ turfId: TURF_ID, date: selectedDate, hour }),
      });
    }
    setBlockedHours((prev) => [...new Set([...prev, ...toBlock])]);
  };

  const unblockAll = async () => {
    await fetch('/api/slots', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turfId: TURF_ID, date: selectedDate, hour: null }),
    });
    // Refetch clean state
    fetchSlots();
  };

  const availableCount = hours.filter((h) => !bookedHours.includes(h) && !blockedHours.includes(h)).length;

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      <div className="mb-6 animate-fade-in-up">
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-text-primary">Slot Management</h1>
        <div className="text-sm text-text-secondary mt-1">Block or unblock time slots — changes sync instantly to the user app</div>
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
                className={`shrink-0 flex flex-col items-center justify-center w-13 h-17 rounded-xl border-2 transition-all duration-200 gap-0.5 ${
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
                      <span className="text-[10px] text-accent-dim font-semibold">₹{PRICE_PER_HOUR}</span>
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
