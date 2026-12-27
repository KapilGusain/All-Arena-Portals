import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateAdmin } from '@/lib/auth-guard';

function maskSecret(val?: string | null): string {
  if (!val) return '';
  if (val.length <= 8) return '••••••••';
  return `${val.slice(0, 6)}••••••${val.slice(-4)}`;
}

// GET /api/admin/razorpay — read masked Razorpay gateway status
export async function GET(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
    const cfg = await prisma.platformConfig.findUnique({ where: { id: 'default' } });
    const keyId = cfg?.razorpayKeyId?.trim() || process.env.RAZORPAY_KEY_ID?.trim() || '';
    const keySecret = cfg?.razorpayKeySecret?.trim() || process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    const webhookSecret =
      cfg?.razorpayWebhookSecret?.trim() || process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
    const webhookUrl = cfg?.razorpayWebhookUrl?.trim() || '';

    return NextResponse.json({
      config: {
        keyId,
        keySecretMasked: maskSecret(keySecret),
        webhookSecretMasked: maskSecret(webhookSecret),
        webhookUrl,
        hasKeyId: Boolean(keyId),
        hasKeySecret: Boolean(keySecret),
        hasWebhookSecret: Boolean(webhookSecret),
        source: cfg?.razorpayKeyId ? 'database' : keyId ? 'env' : 'unconfigured',
        updatedAt: cfg?.updatedAt ?? null,
      },
    });
  } catch (err) {
    console.error('[GET /api/admin/razorpay]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/admin/razorpay — save or test Razorpay gateway credentials
export async function POST(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
    const body = await request.json();
    const action = body.action === 'test' ? 'test' : 'save';

    if (action === 'test') {
      const cfg = await prisma.platformConfig.findUnique({ where: { id: 'default' } });
      const keyId = String(body.keyId || cfg?.razorpayKeyId || process.env.RAZORPAY_KEY_ID || '').trim();
      const keySecret = String(
        body.keySecret || cfg?.razorpayKeySecret || process.env.RAZORPAY_KEY_SECRET || ''
      ).trim();

      if (!keyId || !keySecret) {
        return NextResponse.json(
          { error: 'Key ID and Key Secret are required to test connection.' },
          { status: 400 }
        );
      }

      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders?count=1', {
        headers: { Authorization: `Basic ${authHeader}` },
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        return NextResponse.json(
          { error: errData?.error?.description || `Razorpay rejected credentials (HTTP ${res.status})` },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: `Connected to Razorpay (${keyId.startsWith('rzp_live_') ? 'Live' : 'Test'} mode verified).`,
      });
    }

    const keyId = typeof body.keyId === 'string' ? body.keyId.trim() : undefined;
    const keySecret = typeof body.keySecret === 'string' ? body.keySecret.trim() : undefined;
    const webhookSecret = typeof body.webhookSecret === 'string' ? body.webhookSecret.trim() : undefined;
    const webhookUrl = typeof body.webhookUrl === 'string' ? body.webhookUrl.trim() : undefined;

    if (keyId && !/^rzp_(test|live)_/.test(keyId)) {
      return NextResponse.json(
        { error: 'Razorpay Key ID must start with rzp_test_ or rzp_live_' },
        { status: 400 }
      );
    }

    const existing = await prisma.platformConfig.findUnique({ where: { id: 'default' } });

    await prisma.platformConfig.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        razorpayKeyId: keyId || null,
        razorpayKeySecret: keySecret || null,
        razorpayWebhookSecret: webhookSecret || null,
        razorpayWebhookUrl: webhookUrl || null,
      },
      update: {
        ...(keyId !== undefined ? { razorpayKeyId: keyId || null } : {}),
        ...(keySecret ? { razorpayKeySecret: keySecret } : {}),
        ...(webhookSecret ? { razorpayWebhookSecret: webhookSecret } : {}),
        ...(webhookUrl !== undefined ? { razorpayWebhookUrl: webhookUrl || null } : {}),
        ...(existing ? {} : {}),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Razorpay gateway credentials saved.',
    });
  } catch (err) {
    console.error('[POST /api/admin/razorpay]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
