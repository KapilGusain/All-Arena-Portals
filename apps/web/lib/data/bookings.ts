export interface BookedSlot {
  turfId: string;
  date: string; // YYYY-MM-DD
  hour: number; // 6–22 (6am to 10pm)
}

// Pre-seeded mock bookings (relative to today)
function getDateStr(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

export const MOCK_BOOKINGS: BookedSlot[] = [
  // turf-01
  { turfId: 'turf-01', date: getDateStr(0), hour: 7 },
  { turfId: 'turf-01', date: getDateStr(0), hour: 8 },
  { turfId: 'turf-01', date: getDateStr(0), hour: 18 },
  { turfId: 'turf-01', date: getDateStr(0), hour: 19 },
  { turfId: 'turf-01', date: getDateStr(0), hour: 20 },
  { turfId: 'turf-01', date: getDateStr(1), hour: 9 },
  { turfId: 'turf-01', date: getDateStr(1), hour: 10 },
  { turfId: 'turf-01', date: getDateStr(1), hour: 17 },
  { turfId: 'turf-01', date: getDateStr(2), hour: 6 },
  { turfId: 'turf-01', date: getDateStr(2), hour: 20 },
  { turfId: 'turf-01', date: getDateStr(2), hour: 21 },
  // turf-02
  { turfId: 'turf-02', date: getDateStr(0), hour: 6 },
  { turfId: 'turf-02', date: getDateStr(0), hour: 10 },
  { turfId: 'turf-02', date: getDateStr(0), hour: 11 },
  { turfId: 'turf-02', date: getDateStr(0), hour: 19 },
  { turfId: 'turf-02', date: getDateStr(1), hour: 7 },
  { turfId: 'turf-02', date: getDateStr(1), hour: 8 },
  { turfId: 'turf-02', date: getDateStr(3), hour: 16 },
  { turfId: 'turf-02', date: getDateStr(3), hour: 17 },
  // turf-03
  { turfId: 'turf-03', date: getDateStr(0), hour: 17 },
  { turfId: 'turf-03', date: getDateStr(0), hour: 18 },
  { turfId: 'turf-03', date: getDateStr(0), hour: 19 },
  { turfId: 'turf-03', date: getDateStr(1), hour: 9 },
  { turfId: 'turf-03', date: getDateStr(2), hour: 20 },
  // turf-04
  { turfId: 'turf-04', date: getDateStr(0), hour: 8 },
  { turfId: 'turf-04', date: getDateStr(0), hour: 9 },
  { turfId: 'turf-04', date: getDateStr(0), hour: 18 },
  { turfId: 'turf-04', date: getDateStr(0), hour: 19 },
  { turfId: 'turf-04', date: getDateStr(0), hour: 20 },
  { turfId: 'turf-04', date: getDateStr(1), hour: 10 },
  { turfId: 'turf-04', date: getDateStr(2), hour: 16 },
  { turfId: 'turf-04', date: getDateStr(2), hour: 17 },
  // turf-05
  { turfId: 'turf-05', date: getDateStr(0), hour: 10 },
  { turfId: 'turf-05', date: getDateStr(0), hour: 18 },
  { turfId: 'turf-05', date: getDateStr(0), hour: 19 },
  { turfId: 'turf-05', date: getDateStr(1), hour: 11 },
  // turf-06
  { turfId: 'turf-06', date: getDateStr(0), hour: 6 },
  { turfId: 'turf-06', date: getDateStr(0), hour: 7 },
  { turfId: 'turf-06', date: getDateStr(0), hour: 16 },
  { turfId: 'turf-06', date: getDateStr(0), hour: 17 },
  { turfId: 'turf-06', date: getDateStr(0), hour: 18 },
  { turfId: 'turf-06', date: getDateStr(0), hour: 19 },
  { turfId: 'turf-06', date: getDateStr(1), hour: 8 },
  // turf-07
  { turfId: 'turf-07', date: getDateStr(0), hour: 19 },
  { turfId: 'turf-07', date: getDateStr(0), hour: 20 },
  { turfId: 'turf-07', date: getDateStr(1), hour: 18 },
  // turf-08
  { turfId: 'turf-08', date: getDateStr(0), hour: 9 },
  { turfId: 'turf-08', date: getDateStr(0), hour: 10 },
  { turfId: 'turf-08', date: getDateStr(0), hour: 17 },
  { turfId: 'turf-08', date: getDateStr(1), hour: 20 },
  // turf-09
  { turfId: 'turf-09', date: getDateStr(0), hour: 20 },
  { turfId: 'turf-09', date: getDateStr(0), hour: 21 },
  { turfId: 'turf-09', date: getDateStr(0), hour: 22 },
  { turfId: 'turf-09', date: getDateStr(1), hour: 20 },
  // turf-10
  { turfId: 'turf-10', date: getDateStr(0), hour: 8 },
  { turfId: 'turf-10', date: getDateStr(0), hour: 9 },
  { turfId: 'turf-10', date: getDateStr(0), hour: 10 },
  { turfId: 'turf-10', date: getDateStr(0), hour: 18 },
  { turfId: 'turf-10', date: getDateStr(0), hour: 19 },
  { turfId: 'turf-10', date: getDateStr(1), hour: 7 },
  { turfId: 'turf-10', date: getDateStr(2), hour: 17 },
  // turf-11
  { turfId: 'turf-11', date: getDateStr(0), hour: 18 },
  { turfId: 'turf-11', date: getDateStr(1), hour: 9 },
  // turf-12
  { turfId: 'turf-12', date: getDateStr(0), hour: 7 },
  { turfId: 'turf-12', date: getDateStr(0), hour: 8 },
  { turfId: 'turf-12', date: getDateStr(0), hour: 19 },
  { turfId: 'turf-12', date: getDateStr(1), hour: 17 },
];

export function getBookedHours(turfId: string, date: string): number[] {
  return MOCK_BOOKINGS.filter((b) => b.turfId === turfId && b.date === date).map(
    (b) => b.hour
  );
}
