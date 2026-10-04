import { Router, Request, Response, NextFunction } from 'express';
import prisma from '@turf/db';

export const ownerRouter = Router();

// GET /api/owner/turf — fetch owner's turf details
ownerRouter.get('/turf', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const turf = await prisma.turf.findFirst({
      orderBy: { createdAt: 'asc' },
    });

    if (!turf) {
      res.status(404).json({ success: false, error: 'No turf found' });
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

// PATCH /api/owner/turf — update owner turf details
ownerRouter.patch('/turf', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id, name, tagline, location, city, address, pricePerHour, openHour, closeHour, sports, amenities, images, isActive } = req.body;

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
    if (isActive !== undefined) data.isActive = isActive;

    const updated = await prisma.turf.update({
      where: { id },
      data,
    });

    res.json({ success: true, turf: updated });
  } catch (err) {
    next(err);
  }
});
