// ─── Turf Types ────────────────────────────────────────────────────────────────
export interface TurfData {
  id: string;
  name: string;
  tagline?: string | null;
  location: string;
  city: string;
  address?: string | null;
  mapUrl?: string | null;
  description?: string | null;
  surface: string;
  size: string; // "5-a-side" | "7-a-side" | "11-a-side"
  dimensions?: string | null;
  capacity?: string | null;
  pricePerHour: number;
  openHour: number;
  closeHour: number;
  sports: string[];
  amenities: string[];
  images: string[];
  badge?: string | null;
  rating: number;
  reviewCount: number;
  featured: boolean;
  isActive: boolean;
  ownerId?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

// ─── Booking Types ─────────────────────────────────────────────────────────────
export type BookingStatusType = 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

export interface BookingData {
  id: string;
  bookingRef: string;
  turfId: string;
  turf?: Partial<TurfData>;
  userName: string;
  userPhone: string;
  date: string; // YYYY-MM-DD
  slots: number[]; // array of hours e.g. [10, 11]
  totalAmount: number;
  status: BookingStatusType;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface CreateBookingInput {
  turfId: string;
  date: string;
  slots: number[];
  totalAmount?: number;
  userName: string;
  userPhone: string;
}

// ─── Slot Types ────────────────────────────────────────────────────────────────
export interface BlockedSlotData {
  id: string;
  turfId: string;
  date: string;
  hour: number;
  reason?: string | null;
  createdAt: Date | string;
}

export interface SlotAvailability {
  hour: number;
  label: string;
  period: 'Morning' | 'Afternoon' | 'Evening' | 'Night';
  isBooked: boolean;
  isBlocked: boolean;
  isAvailable: boolean;
  price: number;
}

// ─── Owner & Admin Types ───────────────────────────────────────────────────────
export interface OwnerProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  turfs?: TurfData[];
  createdAt: Date | string;
}

export interface AnalyticsStats {
  totalRevenue: number;
  totalBookings: number;
  activeTurfsCount: number;
  slotUtilizationPercentage: number;
}

// ─── API Response Wrappers ─────────────────────────────────────────────────────
export interface ApiResponse<T = unknown> {
  success?: boolean;
  data?: T;
  error?: string;
  message?: string;
}
