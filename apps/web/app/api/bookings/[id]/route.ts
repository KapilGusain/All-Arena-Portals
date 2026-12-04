import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken } from '@/lib/jwt';
import { invalidateBookingCache } from '@turf/cache';
import { sendBookingCancellationEmail } from '@/lib/email';
import { SITE_CONTACT } from '@/lib/site-config';

// PATCH /api/bookings/[id] — cancel a booking
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { action } = body;

    if (action !== 'cancel') {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    // Auth check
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

    // Find booking
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        turf: { select: { name: true, location: true, city: true } },
        user: { select: { email: true } },
      },
    });

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    // Verify ownership
    if (booking.userId !== payload.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (booking.status !== 'CONFIRMED') {
      return NextResponse.json({ error: 'Only confirmed bookings can be cancelled' }, { status: 400 });
    }

    // Prevent cancellation of bookings whose last slot has already ended
    const slots = JSON.parse(booking.slots as unknown as string) as number[];
    const lastSlot = Math.max(...slots);
    const [year, month, day] = booking.date.split('-').map(Number);
    const endTime = new Date(year, month - 1, day, lastSlot + 1, 0, 0);
    if (endTime <= new Date()) {
      // Auto-complete it in DB and reject the cancel
      await prisma.booking.update({ where: { id }, data: { status: 'COMPLETED' } });
      return NextResponse.json({ error: 'This booking has already ended and cannot be cancelled' }, { status: 400 });
    }

    // Cancel the booking
    await prisma.$transaction(
      async (tx) => {
        await tx.booking.update({
          where: { id },
          data: { status: 'CANCELLED' },
        });
        // Remove booked slot entries so slots become available again
        await tx.bookedSlot.deleteMany({ where: { bookingId: id } });
      },
      { maxWait: 10000, timeout: 25000 }
    );

    await invalidateBookingCache(booking.turfId, booking.date);

    // Fetch linked payment (if any) for online amount & fallback email
    const payment = await prisma.payment.findUnique({
      where: { bookingId: id },
      select: { amountPaid: true, userEmail: true },
    });

    await sendBookingCancellationEmail({
      bookingRef: booking.bookingRef,
      turfName: booking.turf?.name ?? 'Sports Turf',
      turfLocation: booking.turf?.location ?? '',
      turfCity: booking.turf?.city ?? '',
      date: booking.date,
      slots,
      totalAmount: booking.totalAmount,
      paidOnline: payment?.amountPaid ? Math.round(payment.amountPaid / 100) : undefined,
      userName: booking.userName,
      userPhone: booking.userPhone,
      userEmail: booking.user?.email || payment?.userEmail || payload.email,
      cancelledAt: new Date(),
      supportEmail: SITE_CONTACT.email,
    });

    return NextResponse.json({ success: true, message: 'Booking cancelled successfully' });
  } catch (err) {
    console.error('[PATCH /api/bookings/[id]]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
