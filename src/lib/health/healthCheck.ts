import { prisma } from '../../database/prisma';
import { redisClient } from '../redis';
import { isBullMqTransport } from '../transport';

export interface ReadinessResult {
  ready: boolean;
  checks: {
    postgres: boolean;
    redis: boolean;
  };
}

function race<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

async function checkPostgres(ms: number): Promise<boolean> {
  return race(
    (async () => {
      try {
        await prisma.$queryRaw`SELECT 1`;
        return true;
      } catch {
        try {
          await prisma.$queryRawUnsafe('SELECT 1');
          return true;
        } catch {
          return false;
        }
      }
    })(),
    ms,
  ).catch(() => false);
}

async function checkRedis(ms: number): Promise<boolean> {
  return race(
    redisClient.ping().then(() => true),
    ms,
  ).catch(() => false);
}

export async function checkReadiness(timeoutMs = 2000): Promise<ReadinessResult> {
  // GCR-18 / T25 — Redis is a hard dependency only under QUEUE_TRANSPORT=bullmq.
  // Once cut over to pubsub (and Memorystore decommissioned), Redis is off the hot
  // path, so it must NOT gate readiness — otherwise /readyz would flip 503 the
  // moment Redis is deleted. Under pubsub we skip the ping entirely (no connection
  // attempt, no timeout latency) and report redis as satisfied.
  const redisRequired = isBullMqTransport();
  const [postgres, redis] = await Promise.all([
    checkPostgres(timeoutMs),
    redisRequired ? checkRedis(timeoutMs) : Promise.resolve(true),
  ]);

  return { ready: postgres && redis, checks: { postgres, redis } };
}
