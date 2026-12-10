// ─── Phone Number Validation
export function isValidPhone(phone: string): boolean {
  if (!phone) return false;
  // Standard 10-digit Indian mobile number format or standard international regex
  const cleaned = phone.replace(/[\s\-\+\(\)]/g, '');
  return /^[6-9]\d{9}$/.test(cleaned) || /^\d{10,12}$/.test(cleaned);
}

// ─── Date Format Validation (YYYY-MM-DD)
export function isValidDateStr(dateStr: string): boolean {
  if (!dateStr || typeof dateStr !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  return (
    d.getFullYear() === year &&
    d.getMonth() === month - 1 &&
    d.getDate() === day
  );
}

export function isPastDateStr(dateStr: string): boolean {
  if (!isValidDateStr(dateStr)) return true;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [year, month, day] = dateStr.split('-').map(Number);
  const target = new Date(year, month - 1, day);
  return target < today;
}

// ─── Slot Validation
export function isValidSlots(slots: unknown): slots is number[] {
  if (!Array.isArray(slots) || slots.length === 0) return false;
  const unique = new Set(slots);
  if (unique.size !== slots.length) return false;
  return slots.every((s) => typeof s === 'number' && Number.isInteger(s) && s >= 0 && s <= 23);
}

// ─── Slot Block/Unblock Validation
export function validateSlotBlockInput(input: {
  turfId?: string;
  date?: string;
  hour?: unknown;
  courtNumber?: unknown;
  courtCount?: number;
  openHour?: number;
  closeHour?: number;
}): { valid: boolean; error?: string } {
  if (!input.turfId?.trim()) return { valid: false, error: 'Turf ID is required' };
  if (!input.date || !isValidDateStr(input.date)) return { valid: false, error: 'Valid date format (YYYY-MM-DD) is required' };
  if (isPastDateStr(input.date)) return { valid: false, error: 'Cannot block slots for a date in the past' };

  if (input.courtNumber !== undefined && input.courtNumber !== null) {
    const cn = Number(input.courtNumber);
    const maxCourts = input.courtCount ?? 20;
    if (!Number.isInteger(cn) || cn < 1 || cn > maxCourts) {
      return { valid: false, error: `Valid court number (1-${maxCourts}) is required` };
    }
  }

  const h = Number(input.hour);
  if (input.hour === undefined || input.hour === null || !Number.isInteger(h) || h < 0 || h > 23) {
    return { valid: false, error: 'Valid hour (0-23) is required' };
  }

  if (input.openHour !== undefined && input.closeHour !== undefined) {
    if (h < input.openHour || h >= input.closeHour) {
      return {
        valid: false,
        error: `Slot hour (${h}:00) is outside turf operating hours (${input.openHour}:00 - ${input.closeHour}:00)`,
      };
    }
  }

  // Prevent blocking slots that have already started/passed today
  const now = new Date();
  const [bYear, bMonth, bDay] = input.date.split('-').map(Number);
  const blockDate = new Date(bYear, bMonth - 1, bDay);
  const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (blockDate.getTime() === todayDate.getTime() && h <= now.getHours()) {
    return {
      valid: false,
      error: `Cannot block slot (${h}:00) as it has already started or passed for today`,
    };
  }

  return { valid: true };
}

// ─── Booking Request Validation
export interface BookingValidationError {
  valid: boolean;
  errors: string[];
}

export function validateBookingInput(input: {
  turfId?: string;
  date?: string;
  slots?: number[];
  courtNumber?: unknown;
  courtCount?: number;
  userName?: string;
  userPhone?: string;
  openHour?: number;
  closeHour?: number;
}): BookingValidationError {
  const errors: string[] = [];

  if (!input.turfId?.trim()) {
    errors.push('Turf ID is required');
  }

  if (input.courtNumber !== undefined && input.courtNumber !== null) {
    const cn = Number(input.courtNumber);
    const maxCourts = input.courtCount ?? 20;
    if (!Number.isInteger(cn) || cn < 1 || cn > maxCourts) {
      errors.push(`Valid court number (1-${maxCourts}) is required`);
    }
  }

  if (!input.date || !isValidDateStr(input.date)) {
    errors.push('Valid date format (YYYY-MM-DD) is required');
  } else if (isPastDateStr(input.date)) {
    errors.push('Cannot book slots for a date in the past');
  }

  if (!isValidSlots(input.slots)) {
    errors.push('At least one valid unique time slot (hour 0-23) must be selected');
  } else {
    if (input.openHour !== undefined && input.closeHour !== undefined) {
      const invalidSlot = input.slots.find(
        (h) => h < input.openHour! || h >= input.closeHour!
      );
      if (invalidSlot !== undefined) {
        errors.push(
          `Selected slot (${invalidSlot}:00) is outside turf operating hours (${input.openHour}:00 - ${input.closeHour}:00)`
        );
      }
    }

    // Check if booking date is today and any slot has already started/passed
    if (input.date && isValidDateStr(input.date)) {
      const now = new Date();
      const [year, month, day] = input.date.split('-').map(Number);
      const bookingDate = new Date(year, month - 1, day);
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      if (bookingDate.getTime() === today.getTime()) {
        const currentHour = now.getHours();
        const pastSlot = input.slots.find((h) => h <= currentHour);
        if (pastSlot !== undefined) {
          errors.push(
            `Selected slot (${pastSlot}:00) has already started or passed for today`
          );
        }
      }
    }
  }

  if (!input.userName?.trim()) {
    errors.push('User name is required');
  }

  if (!input.userPhone || !isValidPhone(input.userPhone)) {
    errors.push('Valid 10-digit phone number is required');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ─── Turf Data Validation
export function validateTurfInput(input: {
  name?: string;
  city?: string;
  location?: string;
  pricePerHour?: number;
  openHour?: number;
  closeHour?: number;
}): BookingValidationError {
  const errors: string[] = [];

  if (!input.name?.trim()) errors.push('Turf name is required');
  if (!input.city?.trim()) errors.push('City is required');
  if (!input.location?.trim()) errors.push('Location is required');
  if (typeof input.pricePerHour !== 'number' || input.pricePerHour <= 0) {
    errors.push('Price per hour must be a positive number');
  }
  if (
    input.openHour !== undefined &&
    (input.openHour < 0 || input.openHour > 23)
  ) {
    errors.push('Open hour must be between 0 and 23');
  }
  if (
    input.closeHour !== undefined &&
    (input.closeHour < 0 || input.closeHour > 23)
  ) {
    errors.push('Close hour must be between 0 and 23');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
