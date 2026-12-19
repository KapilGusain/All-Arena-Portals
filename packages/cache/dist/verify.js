"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
const index_1 = require("./index");
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../../.env') });
async function main() {
    const client = (0, index_1.getValkeyClient)();
    if (!client) {
        console.log('[VERIFY] VALKEY_URL is empty — testing fail-open fallback behavior...');
        const miss = await (0, index_1.cacheGet)('test:failopen');
        await (0, index_1.cacheSet)('test:failopen', { ok: true }, 10);
        await (0, index_1.cacheDel)('test:failopen');
        const otp = await (0, index_1.checkOtpRateLimit)({
            scope: 'USER',
            email: 'test@example.com',
            ip: '127.0.0.1',
            cooldownSeconds: 60,
            maxAttemptsPerDay: 5,
        });
        if (miss !== null || otp.handledByCache !== false) {
            throw new Error('Fail-open check failed');
        }
        console.log('[VERIFY] Fail-open behavior passed (all ops safely fell back).');
        return;
    }
    console.log('[VERIFY] VALKEY_URL detected — testing live Aiven Valkey round-trip...');
    const ping = await client.ping();
    console.log('[VERIFY] PING ->', ping);
    const testKey = index_1.cacheKeys.slots('verify-turf', '2026-12-01');
    await (0, index_1.cacheSet)(testKey, { bookedHours: [18, 19], blockedHours: [20] }, 30);
    const fetched = await (0, index_1.cacheGet)(testKey);
    if (!fetched || fetched.bookedHours.length !== 2) {
        throw new Error('Live cacheSet/cacheGet round-trip failed');
    }
    await (0, index_1.cacheDel)(testKey);
    const afterDel = await (0, index_1.cacheGet)(testKey);
    if (afterDel !== null) {
        throw new Error('cacheDel did not remove key');
    }
    const v1 = await (0, index_1.getCacheVersion)(index_1.CACHE_NAMESPACES.TURFS_LIST);
    await (0, index_1.bumpCacheVersion)(index_1.CACHE_NAMESPACES.TURFS_LIST);
    const v2 = await (0, index_1.getCacheVersion)(index_1.CACHE_NAMESPACES.TURFS_LIST);
    console.log(`[VERIFY] Version bump: ${v1} -> ${v2}`);
    await client.quit();
    console.log('[VERIFY] Live Aiven Valkey verification passed!');
}
main().catch((err) => {
    console.error('[VERIFY] Failed:', err);
    process.exit(1);
});
