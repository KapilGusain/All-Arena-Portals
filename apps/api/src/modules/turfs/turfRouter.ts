import { Router, Request, Response, NextFunction } from 'express';
import prisma from '@turf/db';

export const turfRouter = Router();

// GET /api/turfs — list all active turfs
turfRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { city, search } = req.query;

    const where: Record<string, unknown> = { isActive: true, approvalStatus: 'APPROVED' };
    if (city && typeof city === 'string') {
      where.city = { contains: city };
    }
    if (search && typeof search === 'string') {
      where.OR = [
        { name: { contains: search } },
        { location: { contains: search } },
        { city: { contains: search } },
      ];
    }

    const turfs = await prisma.turf.findMany({
      where,
      orderBy: [{ featured: 'desc' }, { rating: 'desc' }],
    });

    const parsed = turfs.map((t) => ({
      ...t,
      sports: JSON.parse(t.sports),
      amenities: JSON.parse(t.amenities),
      images: JSON.parse(t.images),
    }));

    res.json({ success: true, turfs: parsed });
  } catch (err) {
    next(err);
  }
});

// GET /api/turfs/:id — single turf details
turfRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const turfId = typeof id === 'string' ? id : Array.isArray(id) ? id[0] : '';
    const turf = await prisma.turf.findUnique({ where: { id: turfId } });

    if (!turf) {
      res.status(404).json({ success: false, error: 'Turf not found' });
      return;
    }

    res.json({
      success: true,
      turf: {
        ...turf,
        sports: JSON.parse(turf.sports),
        amenities: JSON.parse(turf.amenities),
        images: JSON.parse(turf.images),
      },
    });
  } catch (err) {
    next(err);
  }
});
