import { Router, Request, Response, NextFunction } from 'express';
import prisma from '@turf/db';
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
    if (!turfId || !date || typeof turfId !== 'string' || typeof date !== 'string') {
      res.status(400).json({ success: false, error: 'turfId and date query parameters are required' });
      return;
    }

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

// POST /api/slots/block — owner block slot (AUTHENTICATED)
slotRouter.post('/block', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerId = verifyOwner(req);
    if (!ownerId) {
      res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
      return;
    }

    const { turfId, date, hour, reason } = req.body;
    if (!turfId || !date || hour === undefined) {
      res.status(400).json({ success: false, error: 'turfId, date, and hour are required' });
      return;
    }

    const turf = await prisma.turf.findFirst({ where: { id: turfId, ownerId } });
    if (!turf) {
      res.status(403).json({ success: false, error: 'Forbidden: You do not own this turf' });
      return;
    }

    const slot = await prisma.blockedSlot.upsert({
      where: { turfId_date_hour: { turfId, date, hour: Number(hour) } },
      create: { turfId, date, hour: Number(hour), reason },
      update: { reason },
    });

    res.json({ success: true, slot });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/slots/unblock — owner unblock slot (AUTHENTICATED)
slotRouter.delete('/unblock', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerId = verifyOwner(req);
    if (!ownerId) {
      res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
      return;
    }

    const { turfId, date, hour } = req.body;
    if (!turfId || !date || hour === undefined) {
      res.status(400).json({ success: false, error: 'turfId, date, and hour are required' });
      return;
    }

    const turf = await prisma.turf.findFirst({ where: { id: turfId, ownerId } });
    if (!turf) {
      res.status(403).json({ success: false, error: 'Forbidden: You do not own this turf' });
      return;
    }

    await prisma.blockedSlot.deleteMany({ where: { turfId, date, hour: Number(hour) } });
    res.json({ success: true, message: 'Slot unblocked successfully' });
  } catch (err) {
    next(err);
  }
});
