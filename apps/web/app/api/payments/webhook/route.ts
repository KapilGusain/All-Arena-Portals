import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { sendBookingConfirmationEmail } from '@/lib/email';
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
 * POST /api/payments/webhook
 *
 * Razorpay webhook receiver. Handles:
 *  - payment.captured  → idempotently create the booking if still PENDING
 *  - payment.failed    → mark Payment as FAILED
 *  - order.paid        → (informational, no-op — payment.captured is authoritative)
 *
 * Security: Every request is verified against the HMAC-SHA256 signature
 * sent in the `X-Razorpay-Signature` header using `RAZORPAY_WEBHOOK_SECRET`.
 */
export async function POST(request: NextRequest) {
  const creds = await resolveRazorpayCredentials();
  const webhookSecret = creds.webhookSecret;
  if (!webhookSecret) {
    console.error('[Webhook] RAZORPAY_WEBHOOK_SECRET is not configured.');
    return NextResponse.json({ error: 'Webhook secret not configured.' }, { status: 500 });
  }

  // ── Read raw body for signature verification ──────────────────────────────
  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') ?? '';

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuffer = Buffer.from(expectedSignature);
  const sigBuffer = Buffer.from(signature);
  if (expectedBuffer.length !== sigBuffer.length || !crypto.timingSafeEqual(expectedBuffer, sigBuffer)) {
    console.warn('[Webhook] Signature mismatch — possible spoofed request.');
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
  }

  // ── Parse event ───────────────────────────────────────────────────────────
  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const eventType: string = event?.event ?? '';

  try {
    // ── payment.captured ──────────────────────────────────────────────────────
    if (eventType === 'payment.captured') {
      const paymentEntity = event?.payload?.payment?.entity;
      const razorpayOrderId: string | undefined = paymentEntity?.order_id;
      const razorpayPaymentId: string | undefined = paymentEntity?.id;

      if (!razorpayOrderId || !razorpayPaymentId) {
        return NextResponse.json({ error: 'Missing order_id or payment id in payload.' }, { status: 400 });
      }

      const paymentRecord = await prisma.payment.findUnique({ where: { razorpayOrderId } });
      if (!paymentRecord) {
        // No matching payment record — not our order, ignore
        return NextResponse.json({ received: true });
      }

      // Idempotency: if already PAID (or REFUNDED), skip
      if (paymentRecord.status !== 'PENDING') {
        return NextResponse.json({ received: true, skipped: true });
      }

      const { turfId, date, userName, userPhone } = paymentRecord;
      const courtNumber = paymentRecord.courtNumber ?? 1;
      const sortedSlots: number[] = JSON.parse(paymentRecord.slots);

      const turf = await prisma.turf.findUnique({
        where: { id: turfId },
        select: { id: true, name: true, pricePerHour: true, ownerId: true, isActive: true },
      });

      if (!turf || !turf.isActive) {
        // Turf gone — refund automatically
        try {
          const { razorpay } = await getRazorpayAsync();
          await razorpay.payments.refund(razorpayPaymentId, { speed: 'optimum' });
          await prisma.payment.update({
            where: { razorpayOrderId },
            data: { status: 'REFUNDED', razorpayPaymentId },
          });
        } catch (refundErr) {
          console.error('[Webhook] Refund failed for inactive turf:', refundErr);
          await prisma.payment.update({
            where: { razorpayOrderId },
            data: { status: 'FAILED', razorpayPaymentId },
          });
        }
        return NextResponse.json({ received: true });
      }

      // Atomic booking creation (mirrors verify endpoint logic)
      let bookingResult: any;
      let bookingError: string | null = null;

      try {
        bookingResult = await prisma.$transaction(async (tx) => {
          const existingBooked = await tx.bookedSlot.findMany({
            where: { turfId, courtNumber, date, hour: { in: sortedSlots } },
          });
          if (existingBooked.length > 0) throw new Error('SLOT_ALREADY_BOOKED');

          const existingBlocked = await tx.blockedSlot.findMany({
            where: { turfId, courtNumber, date, hour: { in: sortedSlots } },
          });
          if (existingBlocked.length > 0) throw new Error('SLOT_BLOCKED_BY_OWNER');

          const user = paymentRecord.userId
            ? await tx.user.findUnique({ where: { id: paymentRecord.userId } })
            : await tx.user.findUnique({ where: { phone: userPhone.trim() } });
          if (!user) throw new Error('USER_NOT_FOUND');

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
        bookingError = txErr.message;
      }

      if (bookingResult) {
        // Success — mark payment PAID and link booking
        await prisma.payment.update({
          where: { razorpayOrderId },
          data: { status: 'PAID', razorpayPaymentId, bookingId: bookingResult.id },
        });

        const parsedBooking = {
          ...bookingResult,
          slots: JSON.parse(bookingResult.slots) as number[],
        };

        // Realtime updates (best-effort)
        const [allBooked, allBlocked] = await Promise.all([
          prisma.bookedSlot.findMany({ where: { turfId, courtNumber, date }, select: { hour: true } }),
          prisma.blockedSlot.findMany({ where: { turfId, courtNumber, date }, select: { hour: true } }),
        ]);
        const updatedBookedHours = [
          ...new Set([...allBooked.map((b) => b.hour), ...allBlocked.map((b) => b.hour)]),
        ];
        await Promise.all([
          emitRealtimeEvent('slot_updated', turfId, turf.ownerId, date, {
            turfId, date, courtNumber, bookedHours: updatedBookedHours,
          }),
          emitRealtimeEvent('booking_created', undefined, turf.ownerId, date, parsedBooking),
        ]);

        // Confirmation email (async, non-blocking)
        (async () => {
          try {
            const turfFull = await prisma.turf.findUnique({
              where: { id: turfId },
              select: {
                name: true, location: true, city: true, courtCount: true,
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
            console.warn('[WebhookBookingEmail]', e);
          }
        })();

      } else {
        // Slots taken — auto-refund
        let refundStatus: 'FAILED' | 'REFUNDED' = 'FAILED';
        try {
          const { razorpay } = await getRazorpayAsync();
          await razorpay.payments.refund(razorpayPaymentId, { speed: 'optimum' });
          refundStatus = 'REFUNDED';
        } catch (refundErr) {
          console.error('[Webhook] Auto-refund failed:', refundErr);
        }
        await prisma.payment.update({
          where: { razorpayOrderId },
          data: { status: refundStatus, razorpayPaymentId },
        });
      }

      return NextResponse.json({ received: true });
    }

    // ── payment.failed ────────────────────────────────────────────────────────
    if (eventType === 'payment.failed') {
      const paymentEntity = event?.payload?.payment?.entity;
      const razorpayOrderId: string | undefined = paymentEntity?.order_id;
      const razorpayPaymentId: string | undefined = paymentEntity?.id;

      if (!razorpayOrderId) {
        return NextResponse.json({ error: 'Missing order_id in payload.' }, { status: 400 });
      }

      const paymentRecord = await prisma.payment.findUnique({ where: { razorpayOrderId } });
      if (!paymentRecord || paymentRecord.status !== 'PENDING') {
        return NextResponse.json({ received: true, skipped: true });
      }

      await prisma.payment.update({
        where: { razorpayOrderId },
        data: {
          status: 'FAILED',
          ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
        },
      });

      return NextResponse.json({ received: true });
    }

    // ── refund.processed ──────────────────────────────────────────────────────
    if (eventType === 'refund.processed') {
      const refundEntity = event?.payload?.refund?.entity;
      const razorpayPaymentId: string | undefined = refundEntity?.payment_id;
      const refundId: string | undefined = refundEntity?.id;
      const refundAmount: number | undefined = refundEntity?.amount;
      if (razorpayPaymentId) {
        await prisma.payment.updateMany({
          where: { razorpayPaymentId },
          data: {
            status: 'REFUNDED',
            refundStatus: 'PROCESSED',
            ...(refundId ? { refundId } : {}),
            ...(typeof refundAmount === 'number' ? { refundAmount } : {}),
          },
        });
      }
      return NextResponse.json({ received: true });
    }

    // ── transfer.processed ────────────────────────────────────────────────────
    if (eventType === 'transfer.processed') {
      const transferEntity = event?.payload?.transfer?.entity;
      const transferId: string | undefined = transferEntity?.id;
      const razorpayPaymentId: string | undefined = transferEntity?.source;
      if (transferId || razorpayPaymentId) {
        await prisma.payment.updateMany({
          where: razorpayPaymentId ? { razorpayPaymentId } : { transferId },
          data: {
            transferStatus: 'PROCESSED',
            ...(transferId ? { transferId } : {}),
            transferredAt: new Date(),
          },
        });
      }
      return NextResponse.json({ received: true });
    }

    // ── order.paid (informational — payment.captured is the authoritative event) ─
    if (eventType === 'order.paid') {
      return NextResponse.json({ received: true, note: 'order.paid acknowledged; payment.captured is processed.' });
    }

    // Unknown event — acknowledge without acting
    return NextResponse.json({ received: true, note: `Unhandled event type: ${eventType}` });

  } catch (err) {
    console.error('[POST /api/payments/webhook]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
