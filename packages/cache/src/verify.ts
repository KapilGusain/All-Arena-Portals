import dotenv from 'dotenv';
import path from 'path';
import {
  CACHE_NAMESPACES,
  bumpCacheVersion,
  cacheDel,
  cacheGet,
  cacheKeys,
  cacheSet,
  checkOtpRateLimit,
  getCacheVersion,
  getValkeyClient,
} from './index';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

async function main() {
  const client = getValkeyClient();

  if (!client) {
    console.log('[VERIFY] VALKEY_URL is empty — testing fail-open fallback behavior...');
    const miss = await cacheGet('test:failopen');
    await cacheSet('test:failopen', { ok: true }, 10);
    await cacheDel('test:failopen');
    const otp = await checkOtpRateLimit({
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

  const testKey = cacheKeys.slots('verify-turf', '2026-12-01');
  await cacheSet(testKey, { bookedHours: [18, 19], blockedHours: [20] }, 30);
  const fetched = await cacheGet<{ bookedHours: number[]; blockedHours: number[] }>(testKey);
  if (!fetched || fetched.bookedHours.length !== 2) {
    throw new Error('Live cacheSet/cacheGet round-trip failed');
  }
  await cacheDel(testKey);
  const afterDel = await cacheGet(testKey);
  if (afterDel !== null) {
    throw new Error('cacheDel did not remove key');
  }

  const v1 = await getCacheVersion(CACHE_NAMESPACES.TURFS_LIST);
  await bumpCacheVersion(CACHE_NAMESPACES.TURFS_LIST);
  const v2 = await getCacheVersion(CACHE_NAMESPACES.TURFS_LIST);
  console.log(`[VERIFY] Version bump: ${v1} -> ${v2}`);

  await client.quit();
  console.log('[VERIFY] Live Aiven Valkey verification passed!');
}

main().catch((err) => {
  console.error('[VERIFY] Failed:', err);
  process.exit(1);
});
