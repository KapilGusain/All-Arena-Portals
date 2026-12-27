import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { sendBookingConfirmationEmail } from '@/lib/email';
import { verifyToken } from '@/lib/jwt';
import { getRazorpayAsync, resolveRazorpayCredentials } from '@/lib/razorpay';

function generateRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = Array.from({ length: 8 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
  return `TRF-${random}`;
}

async function emitRealtimeEvent(
  event: string,
  turfId: string | undefined,
  ownerId: string | undefined,
  date: string,
  payload: unknown
) {
  try {
    const apiUrl = process.env.SOCKET_API_URL || 'http://localhost:5000';
    const secret = process.env.INTERNAL_BROADCAST_SECRET || process.env.JWT_SECRET || '';
    await fetch(`${apiUrl}/api/realtime/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-broadcast-secret': secret },
      body: JSON.stringify({ event, turfId, ownerId, date, payload }),
    });
  } catch (err: any) {
    const reason = err?.cause?.code ?? err?.code ?? err?.message ?? 'unknown';
    console.warn(`[Realtime] broadcast skipped — ${reason}`);
  }
}

/**
 * POST /api/payments/verify
 *
 * Called after user completes Razorpay checkout on client.
 * 1. Validates HMAC signature — if invalid, marks payment FAILED and returns 400.
 * 2. Atomically creates the booking (slot reservation with DB unique constraint).
 * 3. Marks Payment as PAID and links the booking.
 * 4. Sends confirmation email async.
 * 5. Triggers realtime broadcast.
 *
 * Body: { razorpayOrderId, razorpayPaymentId, razorpaySignature }
 */
export async function POST(request: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────────
    const cookieToken = request.cookies.get('auth_token')?.value;
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    const token = cookieToken || headerToken;

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const authPayload = verifyToken(token);
    if (!authPayload?.userId) {
      return NextResponse.json({ error: 'Session expired' }, { status: 401 });
    }

    // ── Parse body ────────────────────────────────────────────────────────────
    const body = await request.json();
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = body;

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        { error: 'Missing payment verification fields.' },
        { status: 400 }
      );
    }

    // ── Fetch pending payment record ──────────────────────────────────────────
    const paymentRecord = await prisma.payment.findUnique({
      where: { razorpayOrderId },
    });

    if (!paymentRecord) {
      return NextResponse.json({ error: 'Payment order not found.' }, { status: 404 });
    }

    if (paymentRecord.status === 'PAID') {
      // Idempotency: already processed
      return NextResponse.json({
        success: true,
        alreadyProcessed: true,
        bookingId: paymentRecord.bookingId,
      });
    }

    // ── Verify HMAC signature ────────────────────────────────────────────────
    const creds = await resolveRazorpayCredentials();
    const keySecret = creds.keySecret;
    const generatedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (generatedSignature !== razorpaySignature) {
      // Mark failed
      await prisma.payment.update({
        where: { razorpayOrderId },
        data: {
          status: 'FAILED',
          razorpayPaymentId,
          razorpaySignature,
        },
      });

      return NextResponse.json(
        { error: 'Payment verification failed. Signature mismatch.' },
        { status: 400 }
      );
    }

    // ── Signature valid — now create booking atomically ───────────────────────
    const { turfId, date, userName, userPhone } = paymentRecord;
    const courtNumber = paymentRecord.courtNumber ?? 1;
    const sortedSlots: number[] = JSON.parse(paymentRecord.slots);

    const turf = await prisma.turf.findUnique({
      where: { id: turfId },
      select: { id: true, name: true, pricePerHour: true, ownerId: true, isActive: true },
    });

    if (!turf || !turf.isActive) {
      await prisma.payment.update({
        where: { razorpayOrderId },
        data: { status: 'FAILED', razorpayPaymentId, razorpaySignature },
      });
      return NextResponse.json(
        { error: 'Turf is no longer available. Your payment will be refunded.' },
        { status: 409 }
      );
    }

    // Atomic booking transaction
    let bookingResult: any;
    try {
      bookingResult = await prisma.$transaction(async (tx) => {
        // Double-check slot availability (race-condition guard)
        const existingBooked = await tx.bookedSlot.findMany({
          where: { turfId, courtNumber, date, hour: { in: sortedSlots } },
        });
        if (existingBooked.length > 0) {
          throw new Error('SLOT_ALREADY_BOOKED');
        }

        const existingBlocked = await tx.blockedSlot.findMany({
          where: { turfId, courtNumber, date, hour: { in: sortedSlots } },
        });
        if (existingBlocked.length > 0) {
          throw new Error('SLOT_BLOCKED_BY_OWNER');
        }

        // Resolve user (accounts cannot be created by phone number)
        const user = paymentRecord.userId
          ? await tx.user.findUnique({ where: { id: paymentRecord.userId } })
          : await tx.user.findUnique({ where: { phone: userPhone.trim() } });
        if (!user) {
          throw new Error('USER_NOT_FOUND');
        }

        const newBooking = await tx.booking.create({
          data: {
            bookingRef: generateRef(),
            turfId,
            userId: user.id,
            userName: userName.trim(),
            userPhone: userPhone.trim(),
            date,
            courtNumber,
            slots: JSON.stringify(sortedSlots),
            totalAmount: paymentRecord.totalAmount,
            status: 'CONFIRMED',
          },
          include: {
            turf: { select: { name: true, location: true, pricePerHour: true } },
          },
        });

        // Reserve slots (DB unique constraint prevents race conditions)
        await tx.bookedSlot.createMany({
          data: sortedSlots.map((h) => ({
            bookingId: newBooking.id,
            turfId,
            courtNumber,
            date,
            hour: h,
          })),
        });

        return newBooking;
      }, { maxWait: 10000, timeout: 25000 });
    } catch (txErr: any) {
      // Slots taken after payment — attempt automatic refund via Razorpay
      let refundStatus: 'FAILED' | 'REFUNDED' = 'FAILED';
      let refundError: unknown;
      try {
        const { razorpay } = await getRazorpayAsync();
        await razorpay.payments.refund(razorpayPaymentId, { speed: 'optimum' });
        refundStatus = 'REFUNDED';
      } catch (refundErr) {
        refundError = refundErr;
        console.error('[PaymentVerify] Auto-refund failed:', refundErr);
      }

      await prisma.payment.update({
        where: { razorpayOrderId },
        data: {
          status: refundStatus,
          razorpayPaymentId,
          razorpaySignature,
        },
      });

      if (txErr.message === 'SLOT_ALREADY_BOOKED' || txErr.code === 'P2002') {
        return NextResponse.json(
          {
            error: 'Your payment is being refunded automatically. This may take 5-7 business days.',
            refundPending: refundStatus === 'FAILED',
          },
          { status: 409 }
        );
      }
      if (txErr.message === 'SLOT_BLOCKED_BY_OWNER') {
        return NextResponse.json(
          {
            error: 'Your payment is being refunded automatically. This may take 5-7 business days.',
            refundPending: refundStatus === 'FAILED',
          },
          { status: 409 }
        );
      }
      throw txErr;
    }

    // ── Mark Payment PAID and link booking ────────────────────────────────────
    await prisma.payment.update({
      where: { razorpayOrderId },
      data: {
        status: 'PAID',
        razorpayPaymentId,
        razorpaySignature,
        bookingId: bookingResult.id,
      },
    });

    const parsedBooking = {
      ...bookingResult,
      slots: JSON.parse(bookingResult.slots) as number[],
    };

    // ── Realtime broadcasts ───────────────────────────────────────────────────
    const [allBooked, allBlocked] = await Promise.all([
      prisma.bookedSlot.findMany({ where: { turfId, courtNumber, date }, select: { hour: true } }),
      prisma.blockedSlot.findMany({ where: { turfId, courtNumber, date }, select: { hour: true } }),
    ]);
    const updatedBookedHours = [
      ...new Set([...allBooked.map((b) => b.hour), ...allBlocked.map((b) => b.hour)]),
    ];

    await Promise.all([
      emitRealtimeEvent('slot_updated', turfId, turf.ownerId, date, {
        turfId,
        date,
        courtNumber,
        bookedHours: updatedBookedHours,
      }),
      emitRealtimeEvent('booking_created', undefined, turf.ownerId, date, parsedBooking),
    ]);

    // ── Confirmation email (async, non-blocking) ──────────────────────────────
    (async () => {
      try {
        const turfFull = await prisma.turf.findUnique({
          where: { id: turfId },
          select: {
            name: true,
            location: true,
            city: true,
            courtCount: true,
            owner: { select: { name: true, email: true } },
          },
        });
        if (!turfFull) return;

        const userRecord = await prisma.user.findUnique({
          where: { phone: parsedBooking.userPhone },
          select: { email: true },
        });

        await sendBookingConfirmationEmail({
          bookingRef: parsedBooking.bookingRef,
          turfName: turfFull.name,
          turfLocation: turfFull.location,
          turfCity: turfFull.city,
          date: parsedBooking.date,
          courtNumber,
          courtCount: turfFull.courtCount ?? 1,
          slots: parsedBooking.slots,
          totalAmount: parsedBooking.totalAmount,
          paidOnline: 100,
          dueAtVenue: parsedBooking.totalAmount - 100,
          userName: parsedBooking.userName,
          userPhone: parsedBooking.userPhone,
          userEmail: paymentRecord.userEmail ?? userRecord?.email ?? null,
          ownerName: turfFull.owner?.name ?? 'Turf Owner',
          ownerEmail: turfFull.owner?.email ?? null,
        });
      } catch (e) {
        console.warn('[PaymentBookingEmail]', e);
      }
    })();

    return NextResponse.json({
      success: true,
      bookingId: parsedBooking.bookingRef,
      bookingRef: parsedBooking.bookingRef,
      booking: parsedBooking,
    });
  } catch (err) {
    console.error('[POST /api/payments/verify]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
