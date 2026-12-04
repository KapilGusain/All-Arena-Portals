import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * GET /api/bookings/lookup?phone=&ref=
 * Public (unauthenticated) endpoint that lets a guest look up a single booking
 * by providing BOTH their phone number AND the booking reference.
 * Both are required so it can't be used for enumeration.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const phone = searchParams.get('phone')?.trim();
  const ref   = searchParams.get('ref')?.trim().toUpperCase();

  if (!phone || !ref) {
    return NextResponse.json(
      { error: 'Both phone and booking reference are required' },
      { status: 400 }
    );
  }

  // Basic phone sanity check (prevent huge inputs)
  if (phone.length > 20 || ref.length > 20) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  try {
    const booking = await prisma.booking.findFirst({
      where: { userPhone: phone, bookingRef: ref },
      include: {
        turf: {
          select: { id: true, name: true, location: true, images: true, city: true, slug: true, mapUrl: true },
        },
        review: {
          select: { id: true, rating: true, comment: true, createdAt: true },
        },
      },
    });

    if (!booking) {
      return NextResponse.json(
        { error: 'No booking found with that phone and reference' },
        { status: 404 }
      );
    }

    const parsed = {
      ...booking,
      slots: JSON.parse(booking.slots as unknown as string) as number[],
      turf: booking.turf
        ? { ...booking.turf, images: JSON.parse(booking.turf.images as unknown as string) as string[] }
        : null,
    };

    return NextResponse.json({ booking: parsed });
  } catch (err) {
    console.error('[GET /api/bookings/lookup]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
