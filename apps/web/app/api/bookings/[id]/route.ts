import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken } from '@/lib/jwt';
import { invalidateBookingCache } from '@turf/cache';
import { sendBookingCancellationEmail } from '@/lib/email';
import { SITE_CONTACT } from '@/lib/site-config';
import { BOOKING_FEE_PAISE, getRazorpayAsync, triggerOwnerTransfer } from '@/lib/razorpay';

// PATCH /api/bookings/[id] — cancel a booking
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { action, confirmNoRefund } = body;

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
    const earliestSlot = Math.min(...slots);
    const lastSlot = Math.max(...slots);
    const [year, month, day] = booking.date.split('-').map(Number);
    const bookingStartTime = new Date(year, month - 1, day, earliestSlot, 0, 0);
    const endTime = new Date(year, month - 1, day, lastSlot + 1, 0, 0);
    const now = new Date();

    if (endTime <= now) {
      // Auto-complete it in DB and reject the cancel
      await prisma.booking.update({ where: { id }, data: { status: 'COMPLETED' } });
      triggerOwnerTransfer(booking.id, booking.bookingRef, 'COMPLETED').catch((e) =>
        console.warn('[AutoCompleteTransfer]', e)
      );
      return NextResponse.json({ error: 'This booking has already ended and cannot be cancelled' }, { status: 400 });
    }

    // Step B: 3-hour cutoff check (booking_time - 3 hours)
    const threeHoursBefore = new Date(bookingStartTime.getTime() - 3 * 60 * 60 * 1000);
    const isRefundEligible = now <= threeHoursBefore;

    if (!isRefundEligible && confirmNoRefund !== true) {
      return NextResponse.json(
        {
          error:
            'Cancellations within 3 hours of slot start are not eligible for a refund under our No-Refund policy.',
          noRefundPolicy: true,
        },
        { status: 400 }
      );
    }

    // Fetch linked payment before cancelling
    const payment = await prisma.payment.findUnique({
      where: { bookingId: id },
      select: {
        id: true,
        status: true,
        amountPaid: true,
        razorpayPaymentId: true,
        refundId: true,
        userEmail: true,
      },
    });

    // If > 3 hours before and online payment was captured, issue full ₹100 refund via Razorpay
    let refundIssued = false;
    if (
      isRefundEligible &&
      payment &&
      payment.status === 'PAID' &&
      payment.razorpayPaymentId &&
      !payment.refundId
    ) {
      try {
        const { razorpay } = await getRazorpayAsync();
        const refundAmount = payment.amountPaid || BOOKING_FEE_PAISE;
        const refundRes = (await razorpay.payments.refund(payment.razorpayPaymentId, {
          amount: refundAmount,
          speed: 'optimum',
          notes: { bookingId: booking.id, bookingRef: booking.bookingRef, reason: 'cancelled_3h_prior' },
        })) as { id?: string };

        await prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: 'REFUNDED',
            refundId: refundRes?.id ?? null,
            refundAmount,
            refundStatus: 'PROCESSED',
          },
        });
        refundIssued = true;
      } catch (refundErr) {
        console.error('[PATCH /api/bookings/[id] refund]', refundErr);
        await prisma.payment.update({
          where: { id: payment.id },
          data: { refundStatus: 'FAILED' },
        }).catch(() => {});
        return NextResponse.json(
          { error: 'Unable to process your Razorpay refund right now. Please try again or contact support.' },
          { status: 502 }
        );
      }
    }

    // Cancel the booking & release booked slots
    await prisma.$transaction(
      async (tx) => {
        await tx.booking.update({
          where: { id },
          data: { status: 'CANCELLED' },
        });
        await tx.bookedSlot.deleteMany({ where: { bookingId: id } });
      },
      { maxWait: 10000, timeout: 25000 }
    );

    await invalidateBookingCache(booking.turfId, booking.date);

    // Late cancellation (< 3h): no refund issued → transfer ₹80 owner payout
    if (!isRefundEligible && payment?.status === 'PAID') {
      triggerOwnerTransfer(booking.id, booking.bookingRef, 'LATE_CANCELLATION').catch((e) =>
        console.warn('[LateCancelTransfer]', e)
      );
    }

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

    return NextResponse.json({
      success: true,
      refundIssued,
      message: refundIssued
        ? 'Booking cancelled and ₹100 refund initiated to your original payment method.'
        : isRefundEligible
        ? 'Booking cancelled successfully.'
        : 'Booking cancelled without refund (within 3-hour cutoff).',
    });
  } catch (err) {
    console.error('[PATCH /api/bookings/[id]]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
