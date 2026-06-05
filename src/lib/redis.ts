import IORedis, { RedisOptions } from 'ioredis';

/**
 * Builds the IORedis connection options from the environment.
 *
 * TLS in-transit is opt-in via `REDIS_TLS=true` (Memorystore transit
 * encryption / M4-R7). Default off → local dev (docker-compose redis without
 * TLS) and CI are unchanged. `tls: {}` uses the system CA; if Memorystore
 * requires a specific server CA, extend to `tls: { ca: ... }`.
 */
export function buildRedisOptions(): RedisOptions {
  const useTls = process.env.REDIS_TLS === 'true';

  return {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: null, // Required by BullMQ
    ...(useTls ? { tls: {} } : {}), // Memorystore transit encryption (M4-R7)
  };
}

const redisConnection = new IORedis(buildRedisOptions());

export const redisClient = redisConnection;

export default redisConnection;
