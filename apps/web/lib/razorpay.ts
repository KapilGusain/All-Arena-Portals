import Razorpay from 'razorpay';
import prisma from '@/lib/prisma';

let _razorpay: Razorpay | null = null;
let _cachedKeyId = '';

export interface ResolvedRazorpayCreds {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}

export async function resolveRazorpayCredentials(): Promise<ResolvedRazorpayCreds> {
  try {
    const cfg = await prisma.platformConfig.findUnique({ where: { id: 'default' } });
    const keyId = cfg?.razorpayKeyId?.trim() || process.env.RAZORPAY_KEY_ID?.trim() || '';
    const keySecret = cfg?.razorpayKeySecret?.trim() || process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    const webhookSecret =
      cfg?.razorpayWebhookSecret?.trim() || process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
    return { keyId, keySecret, webhookSecret };
  } catch {
    return {
      keyId: process.env.RAZORPAY_KEY_ID?.trim() || '',
      keySecret: process.env.RAZORPAY_KEY_SECRET?.trim() || '',
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '',
    };
  }
}

export function getRazorpay(): Razorpay {
  if (!_razorpay) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      throw new Error(
        'Razorpay credentials are not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your .env file.'
      );
    }

    _razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    _cachedKeyId = keyId;
  }
  return _razorpay;
}

export async function getRazorpayAsync(): Promise<{ razorpay: Razorpay; creds: ResolvedRazorpayCreds }> {
  const creds = await resolveRazorpayCredentials();
  if (!creds.keyId || !creds.keySecret) {
    throw new Error(
      'Razorpay credentials are not configured. Please configure them in Admin Settings or .env.'
    );
  }
  if (!_razorpay || _cachedKeyId !== creds.keyId) {
    _razorpay = new Razorpay({ key_id: creds.keyId, key_secret: creds.keySecret });
    _cachedKeyId = creds.keyId;
  }
  return { razorpay: _razorpay, creds };
}

/** Booking fee charged at time of booking (₹100 in paise) */
export const BOOKING_FEE_PAISE = 100 * 100; // 10000 paise = ₹100
export const BOOKING_FEE_INR = 100;

/** 80/20 platform split of the ₹100 advance */
export const OWNER_SPLIT_PAISE = 80 * 100; // 8000 paise = ₹80
export const PLATFORM_FEE_PAISE = 20 * 100; // 2000 paise = ₹20

/**
 * Idempotently transfers ₹80 (8000 paise) from the captured ₹100 payment
 * to the owner's Razorpay Linked Account via Razorpay Route API.
 */
export async function triggerOwnerTransfer(
  bookingId: string,
  bookingRef: string,
  reason: 'COMPLETED' | 'LATE_CANCELLATION' = 'COMPLETED'
): Promise<{ transferred: boolean; transferId?: string; skippedReason?: string }> {
  const payment = await prisma.payment.findUnique({
    where: { bookingId },
  });

  if (!payment) return { transferred: false, skippedReason: 'no_payment_record' };
  if (payment.status !== 'PAID' || !payment.razorpayPaymentId) {
    return { transferred: false, skippedReason: 'payment_not_paid' };
  }
  if (payment.transferId || payment.transferStatus === 'PROCESSED') {
    return { transferred: true, transferId: payment.transferId ?? undefined, skippedReason: 'already_transferred' };
  }

  let ownerAccountId = payment.ownerAccountId;
  if (!ownerAccountId) {
    const turf = await prisma.turf.findUnique({
      where: { id: payment.turfId },
      select: { owner: { select: { razorpayAccountId: true } } },
    });
    ownerAccountId = turf?.owner?.razorpayAccountId ?? null;
  }

  if (!ownerAccountId) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { transferStatus: 'PENDING' },
    });
    return { transferred: false, skippedReason: 'owner_account_not_linked' };
  }

  const creds = await resolveRazorpayCredentials();
  if (!creds.keyId || !creds.keySecret) {
    return { transferred: false, skippedReason: 'razorpay_not_configured' };
  }

  try {
    const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
    const res = await fetch(`https://api.razorpay.com/v1/payments/${payment.razorpayPaymentId}/transfers`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        transfers: [
          {
            account: ownerAccountId,
            amount: OWNER_SPLIT_PAISE,
            currency: 'INR',
            notes: {
              bookingId,
              bookingRef,
              reason,
            },
          },
        ],
      }),
    });

    const data = await res.json();
    const transferItem = data?.items?.[0];
    if (!res.ok || !transferItem?.id) {
      console.error('[triggerOwnerTransfer] Razorpay transfer failed:', data);
      await prisma.payment.update({
        where: { id: payment.id },
        data: { transferStatus: 'FAILED', ownerAccountId },
      });
      return { transferred: false, skippedReason: data?.error?.description || 'transfer_failed' };
    }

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

    return { transferred: true, transferId: transferItem.id };
  } catch (err) {
    console.error('[triggerOwnerTransfer] Network/API error:', err);
    await prisma.payment.update({
      where: { id: payment.id },
      data: { transferStatus: 'FAILED', ownerAccountId },
    }).catch(() => {});
    return { transferred: false, skippedReason: 'exception' };
  }
}
