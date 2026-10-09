'use client';

import { useState, useRef, useEffect } from 'react';
import { getNext14Days, formatHour, formatHourRange, formatCurrency } from '@/lib/utils';

interface DateTimePickerProps {
  turfId: string;
  pricePerHour: number;
  operatingHours: { open: string; close: string };
  bookedHoursByDate: Record<string, number[]>; // dateStr -> booked hours
  onSelectionChange: (date: string, slots: number[]) => void;
}

function parseHour(timeStr: string): number {
  const [h] = timeStr.split(':').map(Number);
  return h;
}

export default function DateTimePicker({
  pricePerHour,
  operatingHours,
  bookedHoursByDate,
  onSelectionChange,
}: DateTimePickerProps) {
  const days = getNext14Days();
  const [selectedDate, setSelectedDate] = useState(days[0].dateStr);
  const [selectedSlots, setSelectedSlots] = useState<number[]>([]);
  const dateStripRef = useRef<HTMLDivElement>(null);

  const openHour = parseHour(operatingHours.open);
  const closeHour = parseHour(operatingHours.close);

  // Generate available hours
  const allHours: number[] = [];
  for (let h = openHour; h < closeHour; h++) {
    allHours.push(h);
  }

  const bookedHours = bookedHoursByDate[selectedDate] ?? [];

  const nowHour = new Date().getHours();
  const todayStr = days[0].dateStr;

  const isPast = (hour: number) => selectedDate === todayStr && hour <= nowHour;
  const isBooked = (hour: number) => bookedHours.includes(hour);
  const isSelected = (hour: number) => selectedSlots.includes(hour);

  const toggleSlot = (hour: number) => {
    if (isPast(hour) || isBooked(hour)) return;
    const next = selectedSlots.includes(hour)
      ? selectedSlots.filter((h) => h !== hour)
      : [...selectedSlots, hour].sort((a, b) => a - b);
    setSelectedSlots(next);
    onSelectionChange(selectedDate, next);
  };

  const handleDateChange = (dateStr: string) => {
    setSelectedDate(dateStr);
    setSelectedSlots([]);
    onSelectionChange(dateStr, []);
  };

  // Scroll to today chip on mount
  useEffect(() => {
    if (dateStripRef.current) {
      const first = dateStripRef.current.querySelector('.date-chip');
      first?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
    }
  }, []);

  return (
    <div>
      {/* ── Section Label ── */}
      <div className="px-4 pb-3 flex items-center justify-between">
        <div>
          <div className="font-display text-[17px] font-bold text-text-primary">
            Pick a Date
          </div>
          <div className="text-xs text-text-secondary mt-0.5">
            Next 14 days available
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-text-secondary">Opening and Closing</div>
          <div className="font-display text-[13px] font-bold text-accent">
            {operatingHours.open} am – {operatingHours.close} pm
          </div>
        </div>
      </div>

      {/* ── Date Strip ── */}
      <div className="flex gap-2 overflow-x-auto px-4 pt-1 pb-2 [scrollbar-none] [&::-webkit-scrollbar]:hidden" ref={dateStripRef} role="radiogroup" aria-label="Select date">
        {days.map((day) => {
          const isActive = selectedDate === day.dateStr;
          return (
            <button
              key={day.dateStr}
              className={`group shrink-0 flex flex-col items-center justify-center w-13 h-17 rounded-md border-2 border-border bg-elevated cursor-pointer transition-all duration-200 ease-in-out gap-0.5 hover:border-accent ${isActive ? 'border-accent! shadow-[0_4px_16px_var(--color-accent-glow)]' : ''}`}
              onClick={() => handleDateChange(day.dateStr)}
              role="radio"
              aria-checked={isActive}
              aria-label={`${day.dayLabel} ${day.label}${day.isToday ? ', Today' : day.isTomorrow ? ', Tomorrow' : ''}`}
            >
              <span className={`text-[10px] font-semibold tracking-[0.08em] ${isActive ? 'border-accent' : 'text-text-secondary'}`}>{day.dayLabel}</span>
              <span className={`font-display text-[20px] font-extrabold leading-none ${isActive ? 'text-green-400' : 'text-text-primary'}`}>{day.label}</span>
              {day.isToday && <span className={`text-[9px] font-semibold tracking-[0.05em] text-gray-300`}>TODAY</span>}
              {day.isTomorrow && <span className={`text-[9px] font-semibold tracking-[0.05em] text-gray-300`}>TMR</span>}
            </button>
          );
        })}
      </div>

      {/* ── Legend ── */}
      <div className="flex items-center gap-4 px-4 pb-3 flex-wrap">
        <div className="flex items-center gap-1.5 text-[11px] text-text-secondary font-medium">
          <div className="w-2.5 h-2.5 rounded-[3px] bg-elevated border-[1.5px] border-border" />
          Available
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-text-secondary font-medium">
          <div className="w-2.5 h-2.5 rounded-[3px] bg-accent border-[1.5px] border-accent" />
          Selected
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-text-secondary font-medium">
          <div className="w-2.5 h-2.5 rounded-[3px] bg-danger-subtle border border-danger" />
          Booked
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-text-secondary font-medium">
          <div className="w-2.5 h-2.5 rounded-[3px] bg-elevated opacity-35" />
          Past
        </div>
      </div>

      {/* ── Time Slots ── */}
      <div className="px-4 pb-1 font-display text-[17px] font-bold mb-2">
        Time Slots
      </div>

      {allHours.length === 0 ? (
        <div className="empty-state animate-fade-in">
          <span className="empty-icon">🔒</span>
          <div>No slots available for this day</div>
        </div>
      ) : (
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2 md:gap-3 px-4" role="group" aria-label="Select time slots">
          {allHours.map((hour) => {
            const booked = isBooked(hour);
            const past = isPast(hour);
            const selected = isSelected(hour);

            let baseClass = "group relative flex flex-col items-center justify-center py-2.5 px-2 rounded-md border-[1.5px] border-border bg-elevated cursor-pointer transition-all duration-200 ease-in-out gap-0.5 min-h-[60px] overflow-hidden";
            if (booked) {
              baseClass += " !border-transparent !bg-danger-subtle cursor-not-allowed opacity-70";
            } else if (past) {
              baseClass += " opacity-35 cursor-not-allowed pointer-events-none";
            } else if (selected) {
              baseClass += " !border-accent !bg-accent-subtle shadow-[0_0_0_1px_var(--color-accent)] animate-[pulse-glow_2s_infinite]";
            } else {
              baseClass += " hover:border-accent hover:bg-accent-subtle";
            }

            return (
              <button
                key={hour}
                className={baseClass}
                onClick={() => toggleSlot(hour)}
                disabled={booked || past}
                aria-pressed={selected}
                aria-label={`${formatHour(hour)} to ${formatHour(hour + 1)}${booked ? ', Booked' : past ? ', Past' : selected ? ', Selected' : ', Available'}`}
                id={`slot-${hour}`}
              >
                {selected && (
                  <span className="absolute top-1 right-1.5 text-[10px] text-accent font-bold">✓</span>
                )}
                <span className={`font-display text-[13px] font-bold leading-[1.2] text-center ${booked ? 'line-through text-danger' : 'text-text-primary'}`}>
                  {formatHour(hour)}
                  <span className="block text-[11px] font-semibold text-text-secondary mt-0.5">
                    to {formatHour(hour + 1)}
                  </span>
                </span>
                <span className={`text-[10px] font-medium tracking-[0.04em] ${booked ? 'text-danger' : selected ? 'text-accent' : 'text-text-secondary'}`}>
                  {booked ? '🔴 Booked' : past ? 'Past' : selected ? '✓ Selected' : 'Available'}
                </span>
                {!booked && !past && (
                  <span className="text-[10px] font-semibold text-accent-dim">{formatCurrency(pricePerHour)}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* ── Summary strip ── */}
      {selectedSlots.length > 0 && (
        <div className="animate-slide-up mt-4 mx-4 bg-accent-subtle border border-border-accent rounded-md py-3 px-3.5 flex items-center justify-between">
          <div>
            <div className="text-xs text-accent font-semibold">
              {selectedSlots.length} slot{selectedSlots.length > 1 ? 's' : ''} selected
            </div>
            <div className="text-[11px] text-text-secondary mt-0.5 font-mono">
              {selectedSlots.map(formatHourRange).join(', ')}
            </div>
          </div>
          <div className="text-right">
            <div className="font-display font-extrabold text-gray-300">
              {formatCurrency(pricePerHour * selectedSlots.length)}
            </div>
            <div className="text-[10px] text-text-secondary">Total</div>
          </div>
        </div>
      )}
    </div>
  );
}
