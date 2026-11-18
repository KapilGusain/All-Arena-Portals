import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/bookings/availability?turfId=...&dates=2024-01-01,2024-01-02,...
// Returns slot availability for multiple dates in one DB round trip
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const datesParam = searchParams.get('dates');

  if (!turfId || !datesParam) {
    return NextResponse.json({ error: 'turfId and dates are required' }, { status: 400 });
  }

  const dates = datesParam.split(',').filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 14);
  if (dates.length === 0) {
    return NextResponse.json({ error: 'No valid dates provided' }, { status: 400 });
  }

  // Resolve turfId — accept both CUID and slug
  const turf = await prisma.turf.findFirst({
    where: { OR: [{ id: turfId }, { slug: turfId }], isActive: true, approvalStatus: 'APPROVED' },
    select: { id: true },
  });

  if (!turf) {
    return NextResponse.json({ error: 'Turf not found' }, { status: 404 });
  }

  const [booked, blocked] = await Promise.all([
    prisma.bookedSlot.findMany({
      where: { turfId: turf.id, date: { in: dates } },
      select: { date: true, hour: true },
    }),
    prisma.blockedSlot.findMany({
      where: { turfId: turf.id, date: { in: dates } },
      select: { date: true, hour: true },
    }),
  ]);

  // Group by date
  const availability: Record<string, number[]> = {};
  for (const d of dates) availability[d] = [];
  for (const b of booked) availability[b.date]?.push(b.hour);
  for (const b of blocked) availability[b.date]?.push(b.hour);
  // Deduplicate
  for (const d of dates) {
    availability[d] = [...new Set(availability[d])];
  }

  return NextResponse.json({ availability, turfId: turf.id });
}
