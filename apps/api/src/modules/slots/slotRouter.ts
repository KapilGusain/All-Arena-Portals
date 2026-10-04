import { Router, Request, Response, NextFunction } from 'express';
import prisma from '@turf/db';

export const slotRouter = Router();

// GET /api/slots?turfId=&date=
slotRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { turfId, date } = req.query;
    if (!turfId || !date || typeof turfId !== 'string' || typeof date !== 'string') {
      res.status(400).json({ success: false, error: 'turfId and date query parameters are required' });
      return;
    }

    const [bookings, blocked] = await Promise.all([
      prisma.booking.findMany({
        where: { turfId, date, status: { in: ['CONFIRMED', 'COMPLETED'] } },
        select: { slots: true },
      }),
      prisma.blockedSlot.findMany({
        where: { turfId, date },
        select: { hour: true },
      }),
    ]);

    const bookedHours = bookings.flatMap((b) => JSON.parse(b.slots) as number[]);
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

// POST /api/slots/block — owner block slot
slotRouter.post('/block', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { turfId, date, hour, reason } = req.body;
    if (!turfId || !date || hour === undefined) {
      res.status(400).json({ success: false, error: 'turfId, date, and hour are required' });
      return;
    }

    const slot = await prisma.blockedSlot.upsert({
      where: { turfId_date_hour: { turfId, date, hour } },
      create: { turfId, date, hour, reason },
      update: { reason },
    });

    res.json({ success: true, slot });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/slots/unblock — owner unblock slot
slotRouter.delete('/unblock', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { turfId, date, hour } = req.body;
    if (!turfId || !date || hour === undefined) {
      res.status(400).json({ success: false, error: 'turfId, date, and hour are required' });
      return;
    }

    await prisma.blockedSlot.deleteMany({ where: { turfId, date, hour } });
    res.json({ success: true, message: 'Slot unblocked successfully' });
  } catch (err) {
    next(err);
  }
});
