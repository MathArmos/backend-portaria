import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import logger from '../logger';
import { IRateLimitStore } from './IRateLimitStore';

/**
 * Postgres-backed sliding-window rate limiter over the `RateLimitHit` table.
 * Each accepted message inserts one row with an `expiresAt = now + window`.
 * The window count is `COUNT(*) WHERE expiresAt > now`, so rows naturally age
 * out without an explicit cleanup on the hot path (TTL purge handled by T24).
 *
 * Both methods are fail-open — a DB outage must never wedge the webhook or the
 * login endpoint, mirroring the prior Redis posture.
 */
export class PrismaRateLimitStore implements IRateLimitStore {
  constructor(private prisma: PrismaClient) {}

  async isAllowed(
    tenantId: string,
    key: string,
    maxHits: number,
    windowSeconds: number,
  ): Promise<boolean> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + windowSeconds * 1000);
    const id = crypto.randomUUID();

    try {
      // Atomic conditional insert: the row is written ONLY if the live-hit count
      // for this (tenantId, bucket) is still below maxHits. `INSERT ... SELECT
      // ... WHERE (subquery) < maxHits` writes 1 row when admitted, 0 when over
      // the limit. $executeRaw returns the affected-row count.
      const rows = await this.prisma.$executeRaw`
        INSERT INTO "RateLimitHit" (id, "tenantId", bucket, "hitAt", "expiresAt", "createdAt")
        SELECT ${id}, ${tenantId}, ${key}, ${now}, ${expiresAt}, ${now}
        WHERE (
          SELECT COUNT(*) FROM "RateLimitHit"
          WHERE "tenantId" = ${tenantId} AND bucket = ${key} AND "expiresAt" > ${now}
        ) < ${maxHits}
      `;
      return rows === 1;
    } catch (err) {
      logger.warn({ err, tenantId, key }, '[RateLimitStore] isAllowed DB error — fail open');
      return true;
    }
  }

  async increment(tenantId: string, key: string, windowSeconds: number): Promise<number> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + windowSeconds * 1000);
    const id = crypto.randomUUID();

    try {
      await this.prisma.rateLimitHit.create({
        data: { id, tenantId, bucket: key, hitAt: now, expiresAt },
      });

      const count = await this.prisma.rateLimitHit.count({
        where: { tenantId, bucket: key, expiresAt: { gt: now } },
      });

      return count;
    } catch (err) {
      logger.warn({ err, tenantId, key }, '[RateLimitStore] increment DB error — fail open (0)');
      return 0;
    }
  }

  async purgeExpired(now: Date = new Date()): Promise<number> {
    try {
      const result = await this.prisma.rateLimitHit.deleteMany({
        where: { expiresAt: { lt: now } },
      });
      return result.count;
    } catch (err) {
      logger.warn({ err }, '[RateLimitStore] purgeExpired DB error — fail open (0)');
      return 0;
    }
  }
}
