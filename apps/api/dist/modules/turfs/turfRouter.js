"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.turfRouter = void 0;
const express_1 = require("express");
const db_1 = __importDefault(require("@turf/db"));
exports.turfRouter = (0, express_1.Router)();
// GET /api/turfs — list all active turfs
exports.turfRouter.get('/', async (req, res, next) => {
    try {
        const { city, search } = req.query;
        const where = { isActive: true, approvalStatus: 'APPROVED' };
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
        const turfs = await db_1.default.turf.findMany({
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
    }
    catch (err) {
        next(err);
    }
});
// GET /api/turfs/:id — single turf details
exports.turfRouter.get('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;
        const turfId = typeof id === 'string' ? id : Array.isArray(id) ? id[0] : '';
        const turf = await db_1.default.turf.findUnique({ where: { id: turfId } });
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
    }
    catch (err) {
        next(err);
    }
});
