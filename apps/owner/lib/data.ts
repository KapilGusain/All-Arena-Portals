// ─── Types ───────────────────────────────────────────────────────────────────

export interface OwnerTurf {
  id: string;
  name: string;
  location: string;
  city: string;
  address: string;
  mapUrl: string;
  images: string[];
  size: string;
  dimensions: string;
  capacity: string;
  surface: 'Natural Grass' | 'Artificial Turf' | 'Synthetic';
  sports: string[];
  pricePerHour: number;
  operatingHours: { open: string; close: string };
  amenities: { icon: string; label: string }[];
  description: string;
  badge?: string;
  rating: number;
  reviewCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface Booking {
  id: string;
  turfId: string;
  userName: string;
  userPhone: string;
  date: string;
  slots: number[]; // hours booked
  totalAmount: number;
  status: 'pending' | 'confirmed' | 'rejected' | 'completed';
  createdAt: string;
}

export interface SlotBlock {
  date: string;
  hour: number;
  isBlocked: boolean;
}

// ─── Mock Owner Turf Data ─────────────────────────────────────────────────────

export const OWNER_TURF: OwnerTurf = {
  id: 'turf-owner-001',
  name: 'Green Arena Sports Hub',
  location: 'Sector 18, Noida',
  city: 'Noida',
  address: 'Plot 45, Block B, Sector 18, Noida, UP 201301',
  mapUrl: 'https://maps.google.com/?q=Sector+18+Noida',
  images: [
    'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=800&q=80',
    'https://images.unsplash.com/photo-1551958219-acbc42e03de8?w=800&q=80',
    'https://images.unsplash.com/photo-1606925797300-0b35e9d1794e?w=800&q=80',
  ],
  size: '7-a-side',
  dimensions: '60m × 40m',
  capacity: '14 players',
  surface: 'Artificial Turf',
  sports: ['Football', 'Futsal'],
  pricePerHour: 1200,
  operatingHours: { open: '6', close: '11' },
  amenities: [
    { icon: '💡', label: 'Floodlights' },
    { icon: '🚿', label: 'Changing Rooms' },
    { icon: '🚗', label: 'Free Parking' },
    { icon: '💧', label: 'Drinking Water' },
    { icon: '🏪', label: 'Canteen' },
    { icon: '📹', label: 'CCTV' },
  ],
  description:
    'State-of-the-art artificial turf facility in the heart of Noida. Perfect for football and futsal enthusiasts with professional-grade equipment and facilities.',
  badge: '⭐ Top Rated',
  rating: 4.8,
  reviewCount: 142,
  isActive: true,
  createdAt: '2024-01-15',
};

// ─── Mock Bookings ────────────────────────────────────────────────────────────

export const MOCK_BOOKINGS: Booking[] = [
  {
    id: 'BK-001',
    turfId: 'turf-owner-001',
    userName: 'Rahul Sharma',
    userPhone: '+91 98765 43210',
    date: '2026-09-25',
    slots: [10, 11, 12],
    totalAmount: 3600,
    status: 'pending',
    createdAt: '2026-09-24T08:30:00Z',
  },
  {
    id: 'BK-002',
    turfId: 'turf-owner-001',
    userName: 'Priya Patel',
    userPhone: '+91 87654 32109',
    date: '2026-09-25',
    slots: [18, 19],
    totalAmount: 2400,
    status: 'confirmed',
    createdAt: '2026-09-23T14:00:00Z',
  },
  {
    id: 'BK-003',
    turfId: 'turf-owner-001',
    userName: 'Amit Kumar',
    userPhone: '+91 76543 21098',
    date: '2026-09-24',
    slots: [6, 7],
    totalAmount: 2400,
    status: 'completed',
    createdAt: '2026-09-22T10:00:00Z',
  },
  {
    id: 'BK-004',
    turfId: 'turf-owner-001',
    userName: 'Sneha Singh',
    userPhone: '+91 65432 10987',
    date: '2026-09-26',
    slots: [16, 17, 18],
    totalAmount: 3600,
    status: 'confirmed',
    createdAt: '2026-09-24T09:00:00Z',
  },
  {
    id: 'BK-005',
    turfId: 'turf-owner-001',
    userName: 'Vikram Mehta',
    userPhone: '+91 54321 09876',
    date: '2026-09-24',
    slots: [20, 21],
    totalAmount: 2400,
    status: 'rejected',
    createdAt: '2026-09-23T16:00:00Z',
  },
  {
    id: 'BK-006',
    turfId: 'turf-owner-001',
    userName: 'Deepa Nair',
    userPhone: '+91 43210 98765',
    date: '2026-09-27',
    slots: [8, 9, 10],
    totalAmount: 3600,
    status: 'pending',
    createdAt: '2026-09-24T11:00:00Z',
  },
];

// ─── Utils ────────────────────────────────────────────────────────────────────

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatHour(h: number): string {
  const period = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:00 ${period}`;
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getStatusColor(status: Booking['status']): string {
  switch (status) {
    case 'pending': return 'text-warning bg-[rgba(255,215,64,0.08)] border-[rgba(255,215,64,0.2)]';
    case 'confirmed': return 'text-accent bg-accent-subtle border-border-accent';
    case 'rejected': return 'text-danger bg-danger-subtle border-[rgba(255,82,82,0.2)]';
    case 'completed': return 'text-text-secondary bg-elevated border-border';
    default: return '';
  }
}

export function getStatusLabel(status: Booking['status']): string {
  switch (status) {
    case 'pending': return '⏳ Pending';
    case 'confirmed': return '✅ Confirmed';
    case 'rejected': return '❌ Rejected';
    case 'completed': return '🏁 Completed';
    default: return status;
  }
}

export function getEarningsStats(bookings: Booking[]) {
  const completed = bookings.filter((b) => b.status === 'completed');
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const pending = bookings.filter((b) => b.status === 'pending');

  const totalEarned = completed.reduce((s, b) => s + b.totalAmount, 0);
  const pendingEarnings = confirmed.reduce((s, b) => s + b.totalAmount, 0);

  return {
    totalEarned,
    pendingEarnings,
    completedBookings: completed.length,
    confirmedBookings: confirmed.length,
    pendingBookings: pending.length,
    totalBookings: bookings.length,
  };
}

export function getNext14Days() {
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
      isTomorrow: i === 1,
    });
  }
  return days;
}
