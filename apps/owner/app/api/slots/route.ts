import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateOwner } from '@/lib/auth-guard';
import { isValidDateStr, validateSlotBlockInput } from '@turf/validation';
import { CACHE_TTL, cacheGet, cacheKeys, cacheSet, invalidateSlotCache } from '@turf/cache';

type CachedDateSlots = {
  byCourt?: Record<number, { bookedHours: number[]; blockedHours: number[] }>;
  bookedHours?: number[];
  blockedHours?: number[];
};

// GET /api/slots?turfId=&date=&courtNumber=1 — returns booked + blocked hours for a date & court
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const date = searchParams.get('date');
  const rawCourt = searchParams.get('courtNumber');
  const courtNumber = rawCourt ? Number(rawCourt) : 1;

  if (!turfId || !date || !isValidDateStr(date)) {
    return NextResponse.json({ error: 'Valid turfId and date (YYYY-MM-DD) are required' }, { status: 400 });
  }
  if (!Number.isInteger(courtNumber) || courtNumber < 1 || courtNumber > 20) {
    return NextResponse.json({ error: 'Valid courtNumber (1-20) is required' }, { status: 400 });
  }

  try {
    const cacheKey = cacheKeys.slots(turfId, date);
    let cached = await cacheGet<CachedDateSlots>(cacheKey);

    if (!cached || !cached.byCourt) {
      const [booked, blocked] = await Promise.all([
        prisma.bookedSlot.findMany({
          where: { turfId, date },
          select: { hour: true, courtNumber: true },
        }),
        prisma.blockedSlot.findMany({
          where: { turfId, date },
          select: { hour: true, courtNumber: true },
        }),
      ]);

      const byCourt: Record<number, { bookedHours: number[]; blockedHours: number[] }> = {};
      for (const b of booked) {
        const cn = b.courtNumber ?? 1;
        if (!byCourt[cn]) byCourt[cn] = { bookedHours: [], blockedHours: [] };
        byCourt[cn].bookedHours.push(b.hour);
      }
      for (const b of blocked) {
        const cn = b.courtNumber ?? 1;
        if (!byCourt[cn]) byCourt[cn] = { bookedHours: [], blockedHours: [] };
        byCourt[cn].blockedHours.push(b.hour);
      }
      for (const cn of Object.keys(byCourt)) {
        const num = Number(cn);
        byCourt[num] = {
          bookedHours: [...new Set(byCourt[num].bookedHours)],
          blockedHours: [...new Set(byCourt[num].blockedHours)],
        };
      }

      const newCached = { byCourt };
      await cacheSet(cacheKey, newCached, CACHE_TTL.SLOTS);
      const courtData = byCourt[courtNumber] ?? { bookedHours: [], blockedHours: [] };
      return NextResponse.json({
        bookedHours: courtData.bookedHours,
        blockedHours: courtData.blockedHours,
        courtNumber,
      });
    }

    const courtData = cached.byCourt[courtNumber] ?? { bookedHours: [], blockedHours: [] };
    return NextResponse.json({
      bookedHours: courtData.bookedHours,
      blockedHours: courtData.blockedHours,
      courtNumber,
    });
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

async function broadcastUpdatedSlots(
  turfId: string,
  ownerId: string | undefined,
  date: string,
  courtNumber: number
) {
  const [booked, blocked] = await Promise.all([
    prisma.bookedSlot.findMany({
      where: { turfId, courtNumber, date },
      select: { hour: true },
    }),
    prisma.blockedSlot.findMany({
      where: { turfId, courtNumber, date },
      select: { hour: true },
    }),
  ]);

  const bookedHours = booked.map((b) => b.hour);
  const blockedHours = blocked.map((b) => b.hour);
  const unavailable = [...new Set([...bookedHours, ...blockedHours])];

  await emitRealtimeEvent('slot_updated', turfId, ownerId, date, {
    turfId,
    date,
    courtNumber,
    bookedHours: unavailable,
    blockedHours,
  });
}

// POST /api/slots — block a single slot or batch of slots (Owner only, strictly validated)
export async function POST(request: NextRequest) {
  const auth = await authenticateOwner(request);
  if (!auth.success) return auth.response;

  try {
    const { turfId, date, hour, hours, courtNumber: rawCourt, reason } = await request.json();
    const courtNumber = rawCourt !== undefined && rawCourt !== null ? Number(rawCourt) : 1;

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
        courtNumber,
        courtCount: turf.courtCount ?? 1,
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
        where: { turfId_courtNumber_date_hour: { turfId, courtNumber, date, hour: uniqueHours[0] } },
        create: { turfId, courtNumber, date, hour: uniqueHours[0], reason: cleanReason },
        update: { reason: cleanReason },
      });
    } else {
      await prisma.blockedSlot.createMany({
        data: uniqueHours.map((h) => ({
          turfId,
          courtNumber,
          date,
          hour: h,
          reason: cleanReason,
        })),
        skipDuplicates: true,
      });
    }

    await invalidateSlotCache(turfId, date);
    await broadcastUpdatedSlots(turfId, auth.owner.ownerId, date, courtNumber);

    return NextResponse.json({ success: true, blockedCount: uniqueHours.length });
  } catch (err) {
    console.error('[POST /api/slots]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/slots — unblock a slot or all slots for a date & court (Owner only, strictly validated)
export async function DELETE(request: NextRequest) {
  const auth = await authenticateOwner(request);
  if (!auth.success) return auth.response;

  try {
    const { turfId, date, hour, courtNumber: rawCourt } = await request.json();
    const courtNumber = rawCourt !== undefined && rawCourt !== null ? Number(rawCourt) : 1;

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

    const maxCourts = turf.courtCount ?? 1;
    if (!Number.isInteger(courtNumber) || courtNumber < 1 || courtNumber > maxCourts) {
      return NextResponse.json({ error: `Valid courtNumber (1-${maxCourts}) is required` }, { status: 400 });
    }

    if (hour === null || hour === undefined) {
      // Unblock all for date & court
      await prisma.blockedSlot.deleteMany({ where: { turfId, courtNumber, date } });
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
      await prisma.blockedSlot.deleteMany({ where: { turfId, courtNumber, date, hour: hourNum } });
    }

    await invalidateSlotCache(turfId, date);
    await broadcastUpdatedSlots(turfId, auth.owner.ownerId, date, courtNumber);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[DELETE /api/slots]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
