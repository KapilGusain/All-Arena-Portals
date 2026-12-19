"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ownerRouter = void 0;
const express_1 = require("express");
const db_1 = __importDefault(require("@turf/db"));
const cache_1 = require("@turf/cache");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
exports.ownerRouter = (0, express_1.Router)();
function verifyOwner(req) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    if (!token)
        return null;
    const secret = process.env.OWNER_JWT_SECRET || process.env.JWT_SECRET;
    if (!secret)
        return null;
    try {
        const payload = jsonwebtoken_1.default.verify(token, secret);
        return payload?.ownerId || null;
    }
    catch {
        return null;
    }
}
// GET /api/owner/turf — fetch authenticated owner's turf details
exports.ownerRouter.get('/turf', async (req, res, next) => {
    try {
        const ownerId = verifyOwner(req);
        if (!ownerId) {
            res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
            return;
        }
        const turf = await db_1.default.turf.findFirst({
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
    }
    catch (err) {
        next(err);
    }
});
// PATCH /api/owner/turf — update authenticated owner turf details
exports.ownerRouter.patch('/turf', async (req, res, next) => {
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
        const existing = await db_1.default.turf.findFirst({ where: { id, ownerId } });
        if (!existing) {
            res.status(403).json({ success: false, error: 'Forbidden: You do not own this turf' });
            return;
        }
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
        const updated = await db_1.default.turf.update({
            where: { id },
            data,
        });
        await (0, cache_1.invalidateTurfCache)(updated);
        res.json({ success: true, turf: updated });
    }
    catch (err) {
        next(err);
    }
});
