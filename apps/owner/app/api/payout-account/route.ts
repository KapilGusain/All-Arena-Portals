import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateOwner } from '@/lib/auth-guard';

async function getRazorpayCreds() {
  const cfg = await prisma.platformConfig.findUnique({ where: { id: 'default' } }).catch(() => null);
  return {
    keyId: cfg?.razorpayKeyId?.trim() || process.env.RAZORPAY_KEY_ID?.trim() || '',
    keySecret: cfg?.razorpayKeySecret?.trim() || process.env.RAZORPAY_KEY_SECRET?.trim() || '',
  };
}

function maskPan(pan?: string | null): string | null {
  if (!pan) return null;
  if (pan.length < 6) return '******';
  return `${pan.slice(0, 2)}****${pan.slice(-2)}`;
}

// GET /api/payout-account — get owner's Razorpay Linked Account status
export async function GET(request: NextRequest) {
  const auth = await authenticateOwner(request, { requireApproved: false });
  if (!auth.success) return auth.response;

  try {
    const owner = await prisma.owner.findUnique({
      where: { id: auth.owner.ownerId },
      select: {
        name: true,
        email: true,
        phone: true,
        razorpayAccountId: true,
        razorpayProductId: true,
        razorpayStatus: true,
        businessName: true,
        panNumber: true,
        gstin: true,
        bankAccountHolder: true,
        bankAccountLast4: true,
        bankIfsc: true,
      },
    });

    if (!owner) {
      return NextResponse.json({ error: 'Owner not found' }, { status: 404 });
    }

    return NextResponse.json({
      payoutAccount: {
        ...owner,
        panNumber: maskPan(owner.panNumber),
        connected: Boolean(owner.razorpayAccountId),
      },
    });
  } catch (err) {
    console.error('[GET /api/payout-account]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/payout-account — onboard owner to Razorpay Route Linked Account
export async function POST(request: NextRequest) {
  const auth = await authenticateOwner(request, { requireApproved: false });
  if (!auth.success) return auth.response;

  try {
    const body = await request.json();
    const contactName = String(body.contactName ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const phone = String(body.phone ?? '').replace(/\D/g, '').slice(-10);
    const businessName = String(body.businessName ?? '').trim();
    const panNumber = String(body.panNumber ?? '').trim().toUpperCase();
    const gstin = String(body.gstin ?? '').trim().toUpperCase() || null;
    const bankAccountHolder = String(body.bankAccountHolder ?? '').trim();
    const accountNumber = String(body.accountNumber ?? '').replace(/\s+/g, '');
    const bankIfsc = String(body.bankIfsc ?? '').trim().toUpperCase();

    if (!contactName) return NextResponse.json({ error: 'Contact name is required' }, { status: 400 });
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Valid email is required' }, { status: 400 });
    }
    if (phone.length !== 10) {
      return NextResponse.json({ error: 'Valid 10-digit phone number is required' }, { status: 400 });
    }
    if (!businessName) return NextResponse.json({ error: 'Business / arena name is required' }, { status: 400 });
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panNumber)) {
      return NextResponse.json({ error: 'Valid 10-character PAN number is required (e.g. ABCDE1234F)' }, { status: 400 });
    }
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) {
      return NextResponse.json({ error: 'Invalid GSTIN format' }, { status: 400 });
    }
    if (!bankAccountHolder) return NextResponse.json({ error: 'Account holder name is required' }, { status: 400 });
    if (!/^\d{6,20}$/.test(accountNumber)) {
      return NextResponse.json({ error: 'Valid bank account number (6-20 digits) is required' }, { status: 400 });
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bankIfsc)) {
      return NextResponse.json({ error: 'Valid 11-character IFSC code is required (e.g. HDFC0001234)' }, { status: 400 });
    }

    const creds = await getRazorpayCreds();
    if (!creds.keyId || !creds.keySecret) {
      return NextResponse.json(
        { error: 'Platform Razorpay credentials are not configured yet. Please contact Admin.' },
        { status: 503 }
      );
    }

    const authHeader = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
    const rzpHeaders = {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    };

    const existingOwner = await prisma.owner.findUnique({
      where: { id: auth.owner.ownerId },
      select: { razorpayAccountId: true, razorpayProductId: true },
    });

    let accountId = existingOwner?.razorpayAccountId || '';
    let productId = existingOwner?.razorpayProductId || '';
    let accountStatus = 'PENDING';

    // 1. Create Linked Account if not yet created
    if (!accountId) {
      const accRes = await fetch('https://api.razorpay.com/v2/accounts', {
        method: 'POST',
        headers: rzpHeaders,
        body: JSON.stringify({
          email,
          phone: `+91${phone}`,
          type: 'route',
          reference_id: `owner_${auth.owner.ownerId}`,
          legal_business_name: businessName,
          business_type: 'proprietorship',
          contact_name: contactName,
          profile: {
            category: 'services',
            subcategory: 'sports_and_recreation',
            addresses: {
              registered: {
                street1: businessName,
                street2: 'India',
                city: 'Dehradun',
                state: 'UTTARAKHAND',
                postal_code: '248001',
                country: 'IN',
              },
            },
          },
          legal_info: {
            pan: panNumber,
            ...(gstin ? { gst: gstin } : {}),
          },
        }),
      });

      const accData = await accRes.json();
      if (!accRes.ok || !accData?.id) {
        return NextResponse.json(
          { error: accData?.error?.description || 'Failed to create Razorpay Linked Account' },
          { status: 400 }
        );
      }

      accountId = accData.id;
      accountStatus = (accData.status || 'created').toUpperCase();

      // 2. Create primary stakeholder (best-effort)
      await fetch(`https://api.razorpay.com/v2/accounts/${accountId}/stakeholders`, {
        method: 'POST',
        headers: rzpHeaders,
        body: JSON.stringify({
          name: contactName,
          email,
          kyc: { pan: panNumber },
          relationship: { director: true, executive: true },
        }),
      }).catch(() => {});
    }

    // 3. Request Route product & attach bank settlement account
    if (!productId) {
      const prodRes = await fetch(`https://api.razorpay.com/v2/accounts/${accountId}/products`, {
        method: 'POST',
        headers: rzpHeaders,
        body: JSON.stringify({ product_name: 'route', tnc_accepted: true }),
      });
      const prodData = await prodRes.json().catch(() => ({}));
      if (prodData?.id) {
        productId = prodData.id;
      }
    }

    if (productId) {
      const settleRes = await fetch(
        `https://api.razorpay.com/v2/accounts/${accountId}/products/${productId}`,
        {
          method: 'PATCH',
          headers: rzpHeaders,
          body: JSON.stringify({
            settlements: {
              account_number: accountNumber,
              ifsc_code: bankIfsc,
              beneficiary_name: bankAccountHolder,
            },
            tnc_accepted: true,
          }),
        }
      );
      const settleData = await settleRes.json().catch(() => ({}));
      if (settleData?.activation_status) {
        accountStatus = String(settleData.activation_status).toUpperCase();
      }
    }

    const updated = await prisma.owner.update({
      where: { id: auth.owner.ownerId },
      data: {
        razorpayAccountId: accountId,
        razorpayProductId: productId || null,
        razorpayStatus: accountStatus,
        businessName,
        panNumber,
        gstin,
        bankAccountHolder,
        bankAccountLast4: accountNumber.slice(-4),
        bankIfsc,
      },
      select: {
        razorpayAccountId: true,
        razorpayProductId: true,
        razorpayStatus: true,
        businessName: true,
        panNumber: true,
        gstin: true,
        bankAccountHolder: true,
        bankAccountLast4: true,
        bankIfsc: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Razorpay Linked Account saved and connected for 80/20 automated payouts.',
      payoutAccount: {
        ...updated,
        panNumber: maskPan(updated.panNumber),
        connected: Boolean(updated.razorpayAccountId),
      },
    });
  } catch (err) {
    console.error('[POST /api/payout-account]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
