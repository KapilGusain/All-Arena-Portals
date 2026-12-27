import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getRazorpayAsync, BOOKING_FEE_PAISE, BOOKING_FEE_INR } from '@/lib/razorpay';
import { validateBookingInput } from '@turf/validation';
import { verifyToken } from '@/lib/jwt';

/**
 * POST /api/payments/create-order
 *
 * Creates a Razorpay order for ₹100 booking fee.
 * Validates all booking inputs server-side before creating the order.
 * Saves a Payment record in PENDING state.
 *
 * Body: { turfId, date, slots, userName, userPhone, userEmail? }
 */
export async function POST(request: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────────
    const cookieToken = request.cookies.get('auth_token')?.value;
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    const token = cookieToken || headerToken;

    if (!token) {
      return NextResponse.json(
        { error: 'You must be logged in to book a slot.' },
        { status: 401 }
      );
    }

    const payload = verifyToken(token);
    if (!payload || !payload.userId) {
      return NextResponse.json(
        { error: 'Session expired. Please log in again.' },
        { status: 401 }
      );
    }

    // ── Parse body ────────────────────────────────────────────────────────────
    const body = await request.json();
    const { turfId, date, slots, courtNumber: rawCourt, userName, userPhone, userEmail } = body;
    const courtNumber = rawCourt !== undefined && rawCourt !== null ? Number(rawCourt) : 1;

    // ── Validate turf ─────────────────────────────────────────────────────────
    const turf = await prisma.turf.findUnique({
      where: { id: turfId },
      select: {
        id: true,
        name: true,
        pricePerHour: true,
        courtCount: true,
        openHour: true,
        closeHour: true,
        isActive: true,
        owner: { select: { razorpayAccountId: true } },
      },
    });

    if (!turf || !turf.isActive) {
      return NextResponse.json(
        { error: 'Turf not found or is currently unavailable.' },
        { status: 404 }
      );
    }

    // ── Validate booking inputs ───────────────────────────────────────────────
    const validation = validateBookingInput({
      turfId,
      date,
      slots,
      courtNumber,
      courtCount: turf.courtCount ?? 1,
      userName,
      userPhone,
      openHour: turf.openHour,
      closeHour: turf.closeHour,
    });

    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.errors[0], errors: validation.errors },
        { status: 400 }
      );
    }

    const sortedSlots: number[] = [...(slots as number[])].sort((a, b) => a - b);

    // ── Check slot availability right now (pre-payment guard) ─────────────────
    const [existingBooked, existingBlocked] = await Promise.all([
      prisma.bookedSlot.findMany({
        where: { turfId, courtNumber, date, hour: { in: sortedSlots } },
      }),
      prisma.blockedSlot.findMany({
        where: { turfId, courtNumber, date, hour: { in: sortedSlots } },
      }),
    ]);

    if (existingBooked.length > 0) {
      return NextResponse.json(
        { error: 'One or more selected slots are already booked. Please choose different times.' },
        { status: 409 }
      );
    }

    if (existingBlocked.length > 0) {
      return NextResponse.json(
        { error: 'One or more selected slots are blocked by the owner.' },
        { status: 409 }
      );
    }

    // ── Check active checkout hold (prevent concurrent checkout race) ─────────
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const activeCheckouts = await prisma.payment.findMany({
      where: {
        turfId,
        courtNumber,
        date,
        status: 'PENDING',
        createdAt: { gte: tenMinutesAgo },
        userId: { not: payload.userId },
      },
      select: { slots: true },
    });

    const activeCheckoutHours = activeCheckouts.flatMap((p) => {
      try {
        return JSON.parse(p.slots) as number[];
      } catch {
        return [];
      }
    });

    if (sortedSlots.some((h) => activeCheckoutHours.includes(h))) {
      return NextResponse.json(
        { error: 'One or more selected slots are currently being checked out by another user. Please wait a few moments or choose different times.' },
        { status: 409 }
      );
    }

    // Invalidate any older pending order by this user for this turf/date
    await prisma.payment.updateMany({
      where: {
        turfId,
        date,
        userId: payload.userId,
        status: 'PENDING',
      },
      data: { status: 'FAILED' },
    });

    const totalAmount = turf.pricePerHour * sortedSlots.length;

    // ── Create Razorpay order ─────────────────────────────────────────────────
    const { razorpay, creds } = await getRazorpayAsync();

    const receipt = `TRF-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const order = await razorpay.orders.create({
      amount: BOOKING_FEE_PAISE,
      currency: 'INR',
      receipt: receipt.slice(0, 40),
      notes: {
        turfId,
        turfName: turf.name,
        ownerAccountId: turf.owner?.razorpayAccountId ?? '',
        date,
        courtNumber: String(courtNumber),
        slots: JSON.stringify(sortedSlots),
        userName,
        userPhone,
        totalAmount: String(totalAmount),
      },
    });

    // ── Persist Payment record ────────────────────────────────────────────────
    const payment = await prisma.payment.create({
      data: {
        razorpayOrderId: order.id,
        amountPaid: BOOKING_FEE_PAISE,
        totalAmount,
        status: 'PENDING',
        turfId,
        turfName: turf.name,
        ownerAccountId: turf.owner?.razorpayAccountId ?? null,
        date,
        courtNumber,
        slots: JSON.stringify(sortedSlots),
        userName: userName.trim(),
        userPhone: userPhone.trim(),
        userEmail: userEmail?.trim() ?? null,
        userId: payload.userId,
      },
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      amount: BOOKING_FEE_PAISE,
      currency: 'INR',
      bookingFeeINR: BOOKING_FEE_INR,
      totalAmount,
      turfName: turf.name,
      paymentRecordId: payment.id,
      keyId: creds.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
    });
  } catch (err: any) {
    console.error('[POST /api/payments/create-order]', err);

    // Surface Razorpay config errors clearly in dev
    if (err?.message?.includes('credentials are not configured')) {
      return NextResponse.json(
        { error: 'Payment gateway not configured. Please contact support.' },
        { status: 503 }
      );
    }

    return NextResponse.json({ error: 'Failed to initiate payment. Please try again.' }, { status: 500 });
  }
}
