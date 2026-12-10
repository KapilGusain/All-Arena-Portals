'use client';

import { useState, useRef, useEffect } from 'react';
import { getNext14Days, formatHour, formatHourRange, formatCurrency } from '@/lib/utils';

interface DateTimePickerProps {
  turfId: string;
  pricePerHour: number;
  courtCount?: number;
  operatingHours: { open: string; close: string };
  bookedHoursByDate: Record<string, number[]>;
  bookedHoursByCourtDate?: Record<string, Record<number, number[]>>;
  onSelectionChange: (date: string, slots: number[], courtNumber: number) => void;
  initialDate?: string;
  initialSlots?: number[];
  initialCourt?: number;
}

function parseHour(timeStr: string): number {
  const [h] = timeStr.split(':').map(Number);
  return h;
}

export default function DateTimePicker({
  pricePerHour,
  courtCount = 1,
  operatingHours,
  bookedHoursByDate,
  bookedHoursByCourtDate,
  onSelectionChange,
  initialDate,
  initialSlots,
  initialCourt = 1,
}: DateTimePickerProps) {
  const days = getNext14Days();
  const safeCourtCount = Math.max(1, courtCount);
  const [selectedDate, setSelectedDate] = useState(() =>
    initialDate && days.some((d) => d.dateStr === initialDate)
      ? initialDate
      : days[0].dateStr
  );
  const [selectedCourt, setSelectedCourt] = useState(() =>
    initialCourt >= 1 && initialCourt <= safeCourtCount ? initialCourt : 1
  );
  const [selectedSlots, setSelectedSlots] = useState<number[]>(() =>
    initialSlots && initialSlots.length > 0 ? [...initialSlots].sort((a, b) => a - b) : []
  );
  const dateStripRef = useRef<HTMLDivElement>(null);

  const openHour = parseHour(operatingHours.open);
  const closeHour = parseHour(operatingHours.close);

  const allHours: number[] = [];
  for (let h = openHour; h < closeHour; h++) {
    allHours.push(h);
  }

  const getBookedForCourt = (courtNum: number): number[] => {
    const byCourt = bookedHoursByCourtDate?.[selectedDate]?.[courtNum];
    if (Array.isArray(byCourt)) return byCourt;
    if (courtNum === 1) return bookedHoursByDate[selectedDate] ?? [];
    return [];
  };

  const bookedHours = getBookedForCourt(selectedCourt);
  const nowHour = new Date().getHours();
  const todayStr = days[0].dateStr;

  const isPast = (hour: number) => selectedDate === todayStr && hour <= nowHour;
  const isBooked = (hour: number) => bookedHours.includes(hour);
  const isSelected = (hour: number) => selectedSlots.includes(hour);

  const bookableHours = allHours.filter((h) => !isPast(h));
  const selectedDayObj = days.find((d) => d.dateStr === selectedDate);
  const selectedDateLabel = selectedDayObj
    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
    : selectedDate;

  const toggleSlot = (hour: number) => {
    if (isPast(hour) || isBooked(hour)) return;
    const next = selectedSlots.includes(hour)
      ? selectedSlots.filter((h) => h !== hour)
      : [...selectedSlots, hour].sort((a, b) => a - b);
    setSelectedSlots(next);
    onSelectionChange(selectedDate, next, selectedCourt);
  };

  const handleDateChange = (dateStr: string) => {
    setSelectedDate(dateStr);
    setSelectedSlots([]);
    onSelectionChange(dateStr, [], selectedCourt);
  };

  const handleCourtChange = (courtNum: number) => {
    if (courtNum === selectedCourt) return;
    setSelectedCourt(courtNum);
    setSelectedSlots([]);
    onSelectionChange(selectedDate, [], courtNum);
  };

  useEffect(() => {
    if (dateStripRef.current) {
      const first = dateStripRef.current.querySelector('.date-chip');
      first?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
    }
  }, []);

  return (
    <div className="py-4 space-y-6">
      {/* ── Section Label ── */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-medium text-text-primary">
            Pick a date
          </h2>
          <p className="text-xs text-text-secondary mt-1">
            Next 14 days available
          </p>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-text-muted">Hours</div>
          <div className="font-mono text-xs font-medium text-text-primary tabular-nums mt-0.5">
            {operatingHours.open} – {operatingHours.close}
          </div>
        </div>
      </div>

      {/* ── Date Strip ── */}
      <div
        className="flex gap-2.5 overflow-x-auto py-1 [scrollbar-none] [&::-webkit-scrollbar]:hidden"
        ref={dateStripRef}
        role="radiogroup"
        aria-label="Select date"
      >
        {days.map((day) => {
          const isActive = selectedDate === day.dateStr;
          return (
            <button
              key={day.dateStr}
              type="button"
              className={`date-chip shrink-0 flex flex-col items-center justify-center w-14 h-18 rounded-xl border cursor-pointer transition-[color,background-color,border-color] duration-150 gap-1 ${
                isActive
                  ? 'border-accent bg-accent-subtle text-text-primary'
                  : 'border-border bg-surface text-text-secondary hover:border-white/20 hover:text-text-primary'
              }`}
              onClick={() => handleDateChange(day.dateStr)}
              role="radio"
              aria-checked={isActive}
              aria-label={`${day.dayLabel} ${day.label}${day.isToday ? ', Today' : day.isTomorrow ? ', Tomorrow' : ''}`}
            >
              <span className="text-[10px] font-medium text-text-muted">
                {day.dayLabel}
              </span>
              <span className={`font-mono text-lg font-medium leading-none tabular-nums ${isActive ? 'text-accent' : 'text-text-primary'}`}>
                {day.label}
              </span>
              {day.isToday && <span className="text-[9px] font-medium text-text-secondary">Today</span>}
              {day.isTomorrow && <span className="text-[9px] font-medium text-text-secondary">Tmr</span>}
            </button>
          );
        })}
      </div>

      {/* ── Court Selector (when arena has multiple courts) ── */}
      {safeCourtCount > 1 && (
        <div className="space-y-3 pt-2 border-t border-border">
          <div>
            <h2 className="font-display text-lg font-medium text-text-primary">
              Pick a court
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              {selectedDateLabel} · availability by court
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Select court">
            {Array.from({ length: safeCourtCount }, (_, idx) => idx + 1).map((courtNum) => {
              const isActive = selectedCourt === courtNum;
              const courtBooked = getBookedForCourt(courtNum);
              const freeCount = bookableHours.filter((h) => !courtBooked.includes(h)).length;
              return (
                <button
                  key={courtNum}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => handleCourtChange(courtNum)}
                  className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border text-left transition-[color,background-color,border-color] duration-150 cursor-pointer ${
                    isActive
                      ? 'border-accent bg-accent-subtle/40'
                      : 'border-border bg-surface hover:border-white/20'
                  }`}
                >
                  <div>
                    <div className="font-display text-sm font-semibold text-text-primary">
                      Court {String(courtNum).padStart(2, '0')}
                    </div>
                    <div
                      className={`text-xs mt-0.5 tabular-nums ${
                        isActive ? 'text-accent' : 'text-text-muted'
                      }`}
                    >
                      {freeCount} of {bookableHours.length} slots free
                    </div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center text-[11px] font-bold shrink-0 ${
                      isActive
                        ? 'border-accent text-accent bg-accent/10'
                        : 'border-border text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Legend ── */}
      <div className="flex items-center gap-4 flex-wrap text-xs text-text-secondary">
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-xs bg-surface border border-border" />
          <span>Available</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-xs bg-accent-subtle border border-accent" />
          <span>Selected</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-xs bg-danger-subtle border border-danger/40" />
          <span>Booked</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-xs bg-elevated opacity-40" />
          <span>Past</span>
        </div>
      </div>

      {/* ── Time Slots ── */}
      <div className="space-y-3 pt-2 border-t border-border">
        <h2 className="font-display text-lg font-medium text-text-primary">
          Time slots{safeCourtCount > 1 ? ` · Court ${String(selectedCourt).padStart(2, '0')}` : ''}
        </h2>

        {allHours.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-8 text-center text-sm text-text-secondary">
            No slots available for this day.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3" role="group" aria-label="Select time slots">
            {allHours.map((hour) => {
              const booked = isBooked(hour);
              const past = isPast(hour);
              const selected = isSelected(hour);

              let slotStyle =
                'bg-surface border-border text-text-primary hover:border-white/20 hover:bg-elevated/60 cursor-pointer';
              if (booked) {
                slotStyle = 'bg-danger-subtle border-danger/30 text-danger/80 cursor-not-allowed opacity-75';
              } else if (past) {
                slotStyle = 'bg-surface border-border opacity-35 cursor-not-allowed pointer-events-none';
              } else if (selected) {
                slotStyle = 'bg-accent-subtle border-accent text-text-primary cursor-pointer';
              }

              return (
                <button
                  key={hour}
                  type="button"
                  className={`relative flex flex-col items-center justify-center py-3 px-2.5 rounded-xl border transition-[color,background-color,border-color] duration-150 gap-1 min-h-20 ${slotStyle}`}
                  onClick={() => toggleSlot(hour)}
                  disabled={booked || past}
                  aria-pressed={selected}
                  aria-label={`${formatHour(hour)} to ${formatHour(hour + 1)}${booked ? ', Booked' : past ? ', Past' : selected ? ', Selected' : ', Available'}`}
                  id={`slot-${hour}`}
                >
                  <span className={`font-disply pt-1 text-xs font-medium tabular-nums ${booked ? 'line-through' : ''}`}>
                    {formatHour(hour)} – {formatHour(hour + 1)}
                  </span>
                  <span className={`text-[11px] ${booked ? 'text-danger' : selected ? 'text-accent font-medium' : 'text-text-muted'}`}>
                    {booked ? 'Booked' : past ? 'Past' : selected ? 'Selected' : 'Available'}
                  </span>
                  {!booked && !past && (
                    <span className="font-mono text-[11px] text-text-secondary tabular-nums">
                      {formatCurrency(pricePerHour)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Summary strip ── */}
      {selectedSlots.length > 0 && (
        <div className="bg-card border border-accent/40 rounded-xl p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-text-primary">
              {selectedSlots.length} {selectedSlots.length === 1 ? 'slot' : 'slots'} selected
              {safeCourtCount > 1 ? ` · Court ${String(selectedCourt).padStart(2, '0')}` : ''}
            </div>
            <div className="text-xs text-text-secondary mt-1 font-mono tabular-nums">
              {selectedSlots.map(formatHourRange).join(', ')}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono text-base font-medium text-text-primary tabular-nums">
              {formatCurrency(pricePerHour * selectedSlots.length)}
            </div>
            <div className="text-[11px] text-text-muted">Total</div>
          </div>
        </div>
      )}
    </div>
  );
}
