"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.turfRouter = void 0;
const express_1 = require("express");
const db_1 = __importDefault(require("@turf/db"));
const cache_1 = require("@turf/cache");
exports.turfRouter = (0, express_1.Router)();
// GET /api/turfs — list all active turfs
exports.turfRouter.get('/', async (req, res, next) => {
    try {
        const { city, search } = req.query;
        const cityStr = typeof city === 'string' ? city.trim() : undefined;
        const searchStr = typeof search === 'string' ? search.trim() : undefined;
        const version = await (0, cache_1.getCacheVersion)(cache_1.CACHE_NAMESPACES.TURFS_LIST);
        const cacheKey = cache_1.cacheKeys.apiTurfList(version, { city: cityStr, search: searchStr });
        const cached = await (0, cache_1.cacheGet)(cacheKey);
        if (cached) {
            res.json({ success: true, turfs: cached });
            return;
        }
        const where = { isActive: true, approvalStatus: 'APPROVED' };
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
        await (0, cache_1.cacheSet)(cacheKey, parsed, cache_1.CACHE_TTL.TURF_LIST);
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
        const cacheKey = cache_1.cacheKeys.apiTurfDetail(turfId);
        const cached = await (0, cache_1.cacheGet)(cacheKey);
        if (cached) {
            res.json({ success: true, turf: cached });
            return;
        }
        const turf = await db_1.default.turf.findUnique({ where: { id: turfId } });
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
        await (0, cache_1.cacheSet)(cacheKey, parsed, cache_1.CACHE_TTL.TURF_DETAIL);
        res.json({
            success: true,
            turf: parsed,
        });
    }
    catch (err) {
        next(err);
    }
});
