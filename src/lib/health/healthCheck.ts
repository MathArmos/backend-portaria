import { prisma } from '../../database/prisma';
import { redisClient } from '../redis';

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
  const [postgres, redis] = await Promise.all([checkPostgres(timeoutMs), checkRedis(timeoutMs)]);

  return { ready: postgres && redis, checks: { postgres, redis } };
}
