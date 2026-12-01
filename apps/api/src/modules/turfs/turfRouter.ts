import { Router, Request, Response, NextFunction } from 'express';
import prisma from '@turf/db';
import {
  CACHE_NAMESPACES,
  CACHE_TTL,
  cacheGet,
  cacheKeys,
  cacheSet,
  getCacheVersion,
} from '@turf/cache';

export const turfRouter = Router();

// GET /api/turfs — list all active turfs
turfRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { city, search } = req.query;
    const cityStr = typeof city === 'string' ? city.trim() : undefined;
    const searchStr = typeof search === 'string' ? search.trim() : undefined;

    const version = await getCacheVersion(CACHE_NAMESPACES.TURFS_LIST);
    const cacheKey = cacheKeys.apiTurfList(version, { city: cityStr, search: searchStr });
    const cached = await cacheGet<unknown[]>(cacheKey);
    if (cached) {
      res.json({ success: true, turfs: cached });
      return;
    }

    const where: Record<string, unknown> = { isActive: true, approvalStatus: 'APPROVED' };
    if (cityStr) {
      where.city = { contains: cityStr };
    }
    if (searchStr) {
      where.OR = [
        { name: { contains: searchStr } },
        { location: { contains: searchStr } },
        { city: { contains: searchStr } },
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

    await cacheSet(cacheKey, parsed, CACHE_TTL.TURF_LIST);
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

    const cacheKey = cacheKeys.apiTurfDetail(turfId);
    const cached = await cacheGet<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.json({ success: true, turf: cached });
      return;
    }

    const turf = await prisma.turf.findUnique({ where: { id: turfId } });

    if (!turf) {
      res.status(404).json({ success: false, error: 'Turf not found' });
      return;
    }

    const parsed = {
      ...turf,
      sports: JSON.parse(turf.sports),
      amenities: JSON.parse(turf.amenities),
      images: JSON.parse(turf.images),
    };

    await cacheSet(cacheKey, parsed, CACHE_TTL.TURF_DETAIL);
    res.json({
      success: true,
      turf: parsed,
    });
  } catch (err) {
    next(err);
  }
});
