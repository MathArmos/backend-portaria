import IORedis, { RedisOptions } from 'ioredis';
import { isPubSubTransport } from './transport';

/**
 * Builds the IORedis connection options from the environment.
 *
 * TLS in-transit is opt-in via `REDIS_TLS=true` (Memorystore transit
 * encryption / M4-R7). Default off → local dev (docker-compose redis without
 * TLS) and CI are unchanged. Memorystore presents Google's CA, whose leaf the
 * container trust store can't verify (UNABLE_TO_VERIFY_LEAF_SIGNATURE), so we
 * encrypt without CA verification — safe because Redis is only reachable over
 * the private VPC connector. Mirrors the DB TLS handling in `prisma.ts`.
 */
export function buildRedisOptions(): RedisOptions {
  const useTls = process.env.REDIS_TLS === 'true';

  return {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: null, // Required by BullMQ
    // GCR-18 / T25 — under pubsub Redis is off the hot path and may be
    // decommissioned; don't eagerly connect (and spew reconnect errors) at import.
    // BullMQ (bullmq transport) keeps connecting eagerly as before.
    ...(isPubSubTransport() ? { lazyConnect: true } : {}),
    ...(useTls ? { tls: { rejectUnauthorized: false } } : {}), // Memorystore transit encryption (M4-R7)
  };
}

const redisConnection = new IORedis(buildRedisOptions());

export const redisClient = redisConnection;

export default redisConnection;
