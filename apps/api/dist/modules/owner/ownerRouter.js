"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ownerRouter = void 0;
const express_1 = require("express");
const db_1 = __importDefault(require("@turf/db"));
exports.ownerRouter = (0, express_1.Router)();
// GET /api/owner/turf — fetch owner's turf details
exports.ownerRouter.get('/turf', async (req, res, next) => {
    try {
        const turf = await db_1.default.turf.findFirst({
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
    }
    catch (err) {
        next(err);
    }
});
// PATCH /api/owner/turf — update owner turf details
exports.ownerRouter.patch('/turf', async (req, res, next) => {
    try {
        const { id, name, tagline, location, city, address, pricePerHour, openHour, closeHour, sports, amenities, images, isActive } = req.body;
        const data = {};
        if (name !== undefined)
            data.name = name;
        if (tagline !== undefined)
            data.tagline = tagline;
        if (location !== undefined)
            data.location = location;
        if (city !== undefined)
            data.city = city;
        if (address !== undefined)
            data.address = address;
        if (pricePerHour !== undefined)
            data.pricePerHour = pricePerHour;
        if (openHour !== undefined)
            data.openHour = openHour;
        if (closeHour !== undefined)
            data.closeHour = closeHour;
        if (sports !== undefined)
            data.sports = JSON.stringify(sports);
        if (amenities !== undefined)
            data.amenities = JSON.stringify(amenities);
        if (images !== undefined)
            data.images = JSON.stringify(images);
        if (isActive !== undefined)
            data.isActive = isActive;
        const updated = await db_1.default.turf.update({
            where: { id },
            data,
        });
        res.json({ success: true, turf: updated });
    }
    catch (err) {
        next(err);
    }
});
