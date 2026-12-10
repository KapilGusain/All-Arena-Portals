import { Router, Request, Response, NextFunction } from 'express';
import prisma from '@turf/db';
import { isValidDateStr, validateSlotBlockInput } from '@turf/validation';
import { CACHE_TTL, cacheGet, cacheKeys, cacheSet, invalidateSlotCache } from '@turf/cache';
import jwt from 'jsonwebtoken';

export const slotRouter = Router();

function verifyOwner(req: Request): string | null {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  if (!token) return null;
  const secret = process.env.OWNER_JWT_SECRET || process.env.JWT_SECRET;
  if (!secret) return null;
  try {
    const payload = jwt.verify(token, secret) as { ownerId: string };
    return payload?.ownerId || null;
  } catch {
    return null;
  }
}

// GET /api/slots?turfId=&date= (Public availability)
slotRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { turfId, date } = req.query;
    if (!turfId || !date || typeof turfId !== 'string' || typeof date !== 'string' || !isValidDateStr(date)) {
      res.status(400).json({ success: false, error: 'Valid turfId and date (YYYY-MM-DD) query parameters are required' });
      return;
    }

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

    const { bookedHours, blockedHours } = slotData;

    res.json({
      success: true,
      bookedHours,
      blockedHours,
      allUnavailable: [...new Set([...bookedHours, ...blockedHours])],
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/slots/block — owner block slot (AUTHENTICATED & VALIDATED)
slotRouter.post('/block', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerId = verifyOwner(req);
    if (!ownerId) {
      res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
      return;
    }

    const { turfId, date, hour, courtNumber: rawCourt, reason } = req.body;
    const courtNumber = rawCourt !== undefined && rawCourt !== null ? Number(rawCourt) : 1;

    const turf = await prisma.turf.findFirst({ where: { id: turfId, ownerId } });
    if (!turf) {
      res.status(403).json({ success: false, error: 'Forbidden: You do not own this turf' });
      return;
    }

    const validation = validateSlotBlockInput({
      turfId,
      date,
      hour,
      courtNumber,
      courtCount: turf.courtCount ?? 1,
      openHour: turf.openHour,
      closeHour: turf.closeHour,
    });
    if (!validation.valid) {
      res.status(400).json({ success: false, error: validation.error });
      return;
    }

    const hourNum = Number(hour);
    const cleanReason = typeof reason === 'string' ? reason.slice(0, 200).trim() : null;

    const slot = await prisma.blockedSlot.upsert({
      where: { turfId_courtNumber_date_hour: { turfId, courtNumber, date, hour: hourNum } },
      create: { turfId, courtNumber, date, hour: hourNum, reason: cleanReason },
      update: { reason: cleanReason },
    });

    await invalidateSlotCache(turfId, date);

    res.json({ success: true, slot });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/slots/unblock — owner unblock slot (AUTHENTICATED & VALIDATED)
slotRouter.delete('/unblock', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerId = verifyOwner(req);
    if (!ownerId) {
      res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
      return;
    }

    const { turfId, date, hour, courtNumber: rawCourt } = req.body;
    const courtNumber = rawCourt !== undefined && rawCourt !== null ? Number(rawCourt) : 1;
    if (!turfId || !date || !isValidDateStr(date)) {
      res.status(400).json({ success: false, error: 'Valid turfId and date (YYYY-MM-DD) are required' });
      return;
    }

    const turf = await prisma.turf.findFirst({ where: { id: turfId, ownerId } });
    if (!turf) {
      res.status(403).json({ success: false, error: 'Forbidden: You do not own this turf' });
      return;
    }

    if (hour === null || hour === undefined) {
      await prisma.blockedSlot.deleteMany({ where: { turfId, courtNumber, date } });
    } else {
      const hourNum = Number(hour);
      if (!Number.isInteger(hourNum) || hourNum < 0 || hourNum > 23) {
        res.status(400).json({ success: false, error: 'Valid hour (0-23) is required' });
        return;
      }
      if (hourNum < turf.openHour || hourNum >= turf.closeHour) {
        res.status(400).json({
          success: false,
          error: `Slot hour (${hourNum}:00) is outside operating hours (${turf.openHour}:00 - ${turf.closeHour}:00)`,
        });
        return;
      }
      await prisma.blockedSlot.deleteMany({ where: { turfId, courtNumber, date, hour: hourNum } });
    }

    await invalidateSlotCache(turfId, date);

    res.json({ success: true, message: 'Slot unblocked successfully' });
  } catch (err) {
    next(err);
  }
});
