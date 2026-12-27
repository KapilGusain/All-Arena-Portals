import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateOwner } from '@/lib/auth-guard';
import { invalidateBookingCache } from '@turf/cache';

const OWNER_SPLIT_PAISE = 8000; // ₹80 of ₹100 booking advance

async function triggerOwnerTransferOnComplete(bookingId: string, bookingRef: string) {
  try {
    const payment = await prisma.payment.findUnique({ where: { bookingId } });
    if (!payment || payment.status !== 'PAID' || !payment.razorpayPaymentId) return;
    if (payment.transferId || payment.transferStatus === 'PROCESSED') return;

    let ownerAccountId = payment.ownerAccountId;
    if (!ownerAccountId) {
      const turf = await prisma.turf.findUnique({
        where: { id: payment.turfId },
        select: { owner: { select: { razorpayAccountId: true } } },
      });
      ownerAccountId = turf?.owner?.razorpayAccountId ?? null;
    }
    if (!ownerAccountId) return;

    const cfg = await prisma.platformConfig.findUnique({ where: { id: 'default' } }).catch(() => null);
    const keyId = cfg?.razorpayKeyId?.trim() || process.env.RAZORPAY_KEY_ID?.trim() || '';
    const keySecret = cfg?.razorpayKeySecret?.trim() || process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    if (!keyId || !keySecret) return;

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const res = await fetch(`https://api.razorpay.com/v1/payments/${payment.razorpayPaymentId}/transfers`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        transfers: [
          {
            account: ownerAccountId,
            amount: OWNER_SPLIT_PAISE,
            currency: 'INR',
            notes: { bookingId, bookingRef, reason: 'COMPLETED' },
          },
        ],
      }),
    });
    const data = await res.json();
    const transferItem = data?.items?.[0];
    if (res.ok && transferItem?.id) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          ownerAccountId,
          transferId: transferItem.id,
          transferAmount: OWNER_SPLIT_PAISE,
          transferStatus: 'PROCESSED',
          transferredAt: new Date(),
        },
      });
    } else {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { transferStatus: 'FAILED', ownerAccountId },
      });
    }
  } catch (err) {
    console.warn('[OwnerBookingCompleteTransfer]', err);
  }
}

// PATCH /api/bookings/[id] — update booking status (complete / cancel)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateOwner(request);
  if (!auth.success) return auth.response;

  try {
    const { id } = await params;
    const { status } = await request.json();

    const allowed = ['CONFIRMED', 'COMPLETED', 'CANCELLED'];
    if (!allowed.includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { turf: { select: { ownerId: true } } },
    });

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (!booking.turf || booking.turf.ownerId !== auth.owner.ownerId) {
      return NextResponse.json({ error: 'Access denied: You do not own this booking' }, { status: 403 });
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: { status },
    });

    // If cancelled, release slot constraint; if completed, trigger ₹80 Route transfer
    if (status === 'CANCELLED') {
      await prisma.bookedSlot.deleteMany({
        where: { bookingId: id },
      });
    } else if (status === 'COMPLETED') {
      triggerOwnerTransferOnComplete(updated.id, updated.bookingRef).catch(() => {});
    }

    await invalidateBookingCache(booking.turfId, booking.date);

    return NextResponse.json({
      success: true,
      booking: { ...updated, slots: JSON.parse(updated.slots) },
    });
  } catch (err) {
    console.error('[PATCH /api/bookings/[id]]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// GET /api/bookings/[id] — get a single booking by id
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateOwner(request);
  if (!auth.success) return auth.response;

  try {
    const { id } = await params;
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { turf: true },
    });

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (!booking.turf || booking.turf.ownerId !== auth.owner.ownerId) {
      return NextResponse.json({ error: 'Access denied: You do not own this booking' }, { status: 403 });
    }

    return NextResponse.json({ booking: { ...booking, slots: JSON.parse(booking.slots) } });
  } catch (err) {
    console.error('[GET /api/bookings/[id]]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
