// ─── Phone Number Validation ───────────────────────────────────────────────────
export function isValidPhone(phone: string): boolean {
  if (!phone) return false;
  // Standard 10-digit Indian mobile number format or standard international regex
  const cleaned = phone.replace(/[\s\-\+\(\)]/g, '');
  return /^[6-9]\d{9}$/.test(cleaned) || /^\d{10,12}$/.test(cleaned);
}

// ─── Date Format Validation (YYYY-MM-DD) ──────────────────────────────────────
export function isValidDateStr(dateStr: string): boolean {
  if (!dateStr || typeof dateStr !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(dateStr);
  return !isNaN(d.getTime());
}

// ─── Slot Validation ──────────────────────────────────────────────────────────
export function isValidSlots(slots: unknown): slots is number[] {
  if (!Array.isArray(slots) || slots.length === 0) return false;
  return slots.every((s) => typeof s === 'number' && Number.isInteger(s) && s >= 0 && s <= 23);
}

// ─── Booking Request Validation ───────────────────────────────────────────────
export interface BookingValidationError {
  valid: boolean;
  errors: string[];
}

export function validateBookingInput(input: {
  turfId?: string;
  date?: string;
  slots?: number[];
  userName?: string;
  userPhone?: string;
}): BookingValidationError {
  const errors: string[] = [];

  if (!input.turfId?.trim()) {
    errors.push('Turf ID is required');
  }

  if (!input.date || !isValidDateStr(input.date)) {
    errors.push('Valid date format (YYYY-MM-DD) is required');
  }

  if (!isValidSlots(input.slots)) {
    errors.push('At least one valid time slot (hour 0-23) must be selected');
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

// ─── Turf Data Validation ──────────────────────────────────────────────────────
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
