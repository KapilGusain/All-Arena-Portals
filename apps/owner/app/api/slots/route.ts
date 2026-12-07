import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateOwner } from '@/lib/auth-guard';
import { isValidDateStr, validateSlotBlockInput } from '@turf/validation';
import { CACHE_TTL, cacheGet, cacheKeys, cacheSet, invalidateSlotCache } from '@turf/cache';

// GET /api/slots?turfId=&date= — returns booked + blocked hours for a date
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const date = searchParams.get('date');

  if (!turfId || !date || !isValidDateStr(date)) {
    return NextResponse.json({ error: 'Valid turfId and date (YYYY-MM-DD) are required' }, { status: 400 });
  }

  try {
    const cacheKey = cacheKeys.slots(turfId, date);
    let slotData = await cacheGet<{ bookedHours: number[]; blockedHours: number[] }>(cacheKey);

    if (!slotData) {
      const [booked, blocked] = await Promise.all([
        prisma.bookedSlot.findMany({
          where: { turfId, date },
          select: { hour: true },
        }),
        prisma.blockedSlot.findMany({
          where: { turfId, date },
          select: { hour: true },
        }),
      ]);

      slotData = {
        bookedHours: booked.map((b) => b.hour),
        blockedHours: blocked.map((b) => b.hour),
      };
      await cacheSet(cacheKey, slotData, CACHE_TTL.SLOTS);
    }

    return NextResponse.json(slotData);
  } catch (err) {
    console.error('[GET /api/slots]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function emitRealtimeEvent(event: string, turfId: string, ownerId: string | undefined, date: string, payload: unknown) {
  try {
    const apiUrl = process.env.SOCKET_API_URL || 'http://localhost:5000';
    const secret = process.env.INTERNAL_BROADCAST_SECRET || process.env.JWT_SECRET || '';
    await fetch(`${apiUrl}/api/realtime/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-broadcast-secret': secret,
      },
      body: JSON.stringify({ event, turfId, ownerId, date, payload }),
    });
  } catch (err) {
    console.warn('[Realtime Broadcast Warning]', err);
  }
}

async function broadcastUpdatedSlots(turfId: string, ownerId: string | undefined, date: string) {
  const [booked, blocked] = await Promise.all([
    prisma.bookedSlot.findMany({
      where: { turfId, date },
      select: { hour: true },
    }),
    prisma.blockedSlot.findMany({
      where: { turfId, date },
      select: { hour: true },
    }),
  ]);

  const bookedHours = booked.map((b) => b.hour);
  const blockedHours = blocked.map((b) => b.hour);
  const unavailable = [...new Set([...bookedHours, ...blockedHours])];

  await emitRealtimeEvent('slot_updated', turfId, ownerId, date, {
    turfId,
    date,
    bookedHours: unavailable,
    blockedHours,
  });
}

// POST /api/slots — block a single slot or batch of slots (Owner only, strictly validated)
export async function POST(request: NextRequest) {
  const auth = await authenticateOwner(request);
  if (!auth.success) return auth.response;

  try {
    const { turfId, date, hour, hours, reason } = await request.json();

    // Verify ownership using verified ownerId from JWT
    const turf = await prisma.turf.findFirst({
      where: { id: turfId, ownerId: auth.owner.ownerId },
    });
    if (!turf) {
      return NextResponse.json({ error: 'Access denied: Turf not found or not owned by you' }, { status: 403 });
    }

    const rawHours: unknown[] = Array.isArray(hours) ? hours : [hour];
    if (rawHours.length === 0) {
      return NextResponse.json({ error: 'At least one hour is required' }, { status: 400 });
    }

    const validHours: number[] = [];
    for (const h of rawHours) {
      const validation = validateSlotBlockInput({
        turfId,
        date,
        hour: h,
        openHour: turf.openHour,
        closeHour: turf.closeHour,
      });
      if (!validation.valid) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
      }
      validHours.push(Number(h));
    }

    const uniqueHours = [...new Set(validHours)];
    const cleanReason = typeof reason === 'string' ? reason.slice(0, 200).trim() : null;

    if (uniqueHours.length === 1) {
      await prisma.blockedSlot.upsert({
        where: { turfId_date_hour: { turfId, date, hour: uniqueHours[0] } },
        create: { turfId, date, hour: uniqueHours[0], reason: cleanReason },
        update: { reason: cleanReason },
      });
    } else {
      await prisma.blockedSlot.createMany({
        data: uniqueHours.map((h) => ({
          turfId,
          date,
          hour: h,
          reason: cleanReason,
        })),
        skipDuplicates: true,
      });
    }

    await invalidateSlotCache(turfId, date);
    await broadcastUpdatedSlots(turfId, auth.owner.ownerId, date);

    return NextResponse.json({ success: true, blockedCount: uniqueHours.length });
  } catch (err) {
    console.error('[POST /api/slots]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/slots — unblock a slot or all slots for a date (Owner only, strictly validated)
export async function DELETE(request: NextRequest) {
  const auth = await authenticateOwner(request);
  if (!auth.success) return auth.response;

  try {
    const { turfId, date, hour } = await request.json();
    if (!turfId || !date || !isValidDateStr(date)) {
      return NextResponse.json({ error: 'Valid turfId and date (YYYY-MM-DD) are required' }, { status: 400 });
    }

    // Verify ownership using verified ownerId from JWT
    const turf = await prisma.turf.findFirst({
      where: { id: turfId, ownerId: auth.owner.ownerId },
    });
    if (!turf) {
      return NextResponse.json({ error: 'Access denied: Turf not found or not owned by you' }, { status: 403 });
    }

    if (hour === null || hour === undefined) {
      // Unblock all for date
      await prisma.blockedSlot.deleteMany({ where: { turfId, date } });
    } else {
      const hourNum = Number(hour);
      if (!Number.isInteger(hourNum) || hourNum < 0 || hourNum > 23) {
        return NextResponse.json({ error: 'Valid hour (0-23) is required' }, { status: 400 });
      }
      if (hourNum < turf.openHour || hourNum >= turf.closeHour) {
        return NextResponse.json(
          { error: `Slot hour (${hourNum}:00) is outside operating hours (${turf.openHour}:00 - ${turf.closeHour}:00)` },
          { status: 400 }
        );
      }
      await prisma.blockedSlot.deleteMany({ where: { turfId, date, hour: hourNum } });
    }

    await invalidateSlotCache(turfId, date);
    await broadcastUpdatedSlots(turfId, auth.owner.ownerId, date);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[DELETE /api/slots]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
