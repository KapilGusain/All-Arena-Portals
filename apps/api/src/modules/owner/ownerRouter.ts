import { Router, Request, Response, NextFunction } from 'express';
import prisma from '@turf/db';
import { invalidateTurfCache } from '@turf/cache';
import jwt from 'jsonwebtoken';

export const ownerRouter = Router();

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

// GET /api/owner/turf — fetch authenticated owner's turf details
ownerRouter.get('/turf', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerId = verifyOwner(req);
    if (!ownerId) {
      res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
      return;
    }

    const turf = await prisma.turf.findFirst({
      where: { ownerId },
      orderBy: { createdAt: 'asc' },
    });

    if (!turf) {
      res.status(404).json({ success: false, error: 'No turf found for this owner' });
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

// PATCH /api/owner/turf — update authenticated owner turf details
ownerRouter.patch('/turf', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerId = verifyOwner(req);
    if (!ownerId) {
      res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
      return;
    }

    const { id, name, tagline, location, city, address, pricePerHour, openHour, closeHour, sports, amenities, images, isActive } = req.body;

    if (!id) {
      res.status(400).json({ success: false, error: 'Turf id is required' });
      return;
    }

    // Verify ownership
    const existing = await prisma.turf.findFirst({ where: { id, ownerId } });
    if (!existing) {
      res.status(403).json({ success: false, error: 'Forbidden: You do not own this turf' });
      return;
    }

    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = name;
    if (tagline !== undefined) data.tagline = tagline;
    if (location !== undefined) data.location = location;
    if (city !== undefined) data.city = city;
    if (address !== undefined) data.address = address;
    if (pricePerHour !== undefined) data.pricePerHour = pricePerHour;
    if (openHour !== undefined) data.openHour = openHour;
    if (closeHour !== undefined) data.closeHour = closeHour;
    if (sports !== undefined) data.sports = JSON.stringify(sports);
    if (amenities !== undefined) data.amenities = JSON.stringify(amenities);
    if (images !== undefined) data.images = JSON.stringify(images);
    if (isActive !== undefined) {
      // Only allow setting isActive=true if turf is APPROVED
      if (isActive === true) {
        if (existing.approvalStatus !== 'APPROVED') {
          res.status(403).json({ success: false, error: 'Cannot activate a turf that has not been approved' });
          return;
        }
      }
      data.isActive = isActive;
    }

    const updated = await prisma.turf.update({
      where: { id },
      data,
    });

    await invalidateTurfCache(updated);

    res.json({ success: true, turf: updated });
  } catch (err) {
    next(err);
  }
});
