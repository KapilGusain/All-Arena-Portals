import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken } from '@/lib/jwt';
import { invalidateTurfCache } from '@turf/cache';

/**
 * POST /api/bookings/[id]/review
 * Allows the authenticated booking owner to rate an arena after their booking is completed.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const cookieToken = request.cookies.get('auth_token')?.value;
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    const token = cookieToken || headerToken;

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = verifyToken(token);
    if (!payload || !payload.userId) {
      return NextResponse.json({ error: 'Unauthorized: Invalid session' }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const rawRating = (body as { rating?: unknown })?.rating;
    const rawComment = (body as { comment?: unknown })?.comment;

    const rating = typeof rawRating === 'number' ? rawRating : Number(rawRating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: 'Rating must be a whole number between 1 and 5' },
        { status: 400 }
      );
    }

    let comment: string | null = null;
    if (typeof rawComment === 'string') {
      const trimmed = rawComment.trim();
      if (trimmed.length > 500) {
        return NextResponse.json(
          { error: 'Review comment must be 500 characters or fewer' },
          { status: 400 }
        );
      }
      comment = trimmed.length > 0 ? trimmed : null;
    }

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        review: { select: { id: true } },
        turf: { select: { id: true, slug: true, rating: true, reviewCount: true } },
      },
    });

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (booking.userId !== payload.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (booking.status === 'CANCELLED') {
      return NextResponse.json(
        { error: 'Cancelled bookings cannot be rated' },
        { status: 400 }
      );
    }

    const slots = JSON.parse(booking.slots as unknown as string) as number[];
    const lastSlot = slots.length > 0 ? Math.max(...slots) : 0;
    const [year, month, day] = booking.date.split('-').map(Number);
    const endTime = new Date(year, month - 1, day, lastSlot + 1, 0, 0);
    const isEnded = endTime <= new Date();

    if (booking.status !== 'COMPLETED' && !isEnded) {
      return NextResponse.json(
        { error: 'You can only rate an arena after your booking is completed' },
        { status: 400 }
      );
    }

    if (booking.review) {
      return NextResponse.json(
        { error: 'You have already rated this booking' },
        { status: 409 }
      );
    }

    const currentCount = booking.turf?.reviewCount ?? 0;
    const currentRating = booking.turf?.rating ?? 0;
    const newCount = currentCount + 1;
    const newRating = Number(
      (((currentRating * currentCount) + rating) / newCount).toFixed(2)
    );

    const review = await prisma.$transaction(
      async (tx) => {
        if (booking.status === 'CONFIRMED') {
          await tx.booking.update({
            where: { id: booking.id },
            data: { status: 'COMPLETED' },
          });
        }

        const created = await tx.review.create({
          data: {
            bookingId: booking.id,
            turfId: booking.turfId,
            userId: payload.userId,
            rating,
            comment,
          },
          select: {
            id: true,
            rating: true,
            comment: true,
            createdAt: true,
          },
        });

        await tx.turf.update({
          where: { id: booking.turfId },
          data: {
            rating: newRating,
            reviewCount: newCount,
          },
        });

        return created;
      },
      { maxWait: 10000, timeout: 25000 }
    );

    await invalidateTurfCache({
      id: booking.turfId,
      slug: booking.turf?.slug,
    }).catch((err) => console.error('[POST /api/bookings/[id]/review cache]', err));

    return NextResponse.json(
      {
        review,
        turfRating: newRating,
        turfReviewCount: newCount,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[POST /api/bookings/[id]/review]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
