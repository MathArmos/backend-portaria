import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import logger from '../logger';
import { IMarkerStore } from './IMarkerStore';

export class PrismaMarkerStore implements IMarkerStore {
  constructor(private prisma: PrismaClient) {}

  async setIfAbsent(tenantId: string, key: string, ttlSeconds: number): Promise<boolean> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);
    const id = crypto.randomUUID();

    try {
      // Atomic upsert: insert the marker OR update it only if the existing entry has
      // expired (WHERE expiresAt < now). If the row exists and is still live, the
      // WHERE condition is false → DO NOTHING → 0 rows affected → duplicate detected.
      const rows = await this.prisma.$executeRaw`
        INSERT INTO "Marker" (id, "tenantId", key, count, "expiresAt", "createdAt", "updatedAt")
        VALUES (${id}, ${tenantId}, ${key}, 1, ${expiresAt}, ${now}, ${now})
        ON CONFLICT ("tenantId", key) DO UPDATE
          SET count = 1, "expiresAt" = ${expiresAt}, "updatedAt" = ${now}
          WHERE "Marker"."expiresAt" IS NOT NULL AND "Marker"."expiresAt" < ${now}
      `;
      return rows === 1;
    } catch (err) {
      logger.warn({ err, tenantId, key }, '[MarkerStore] setIfAbsent DB error — fail open');
      return true;
    }
  }

  async incrWithTtl(tenantId: string, key: string, ttlSeconds: number): Promise<number> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);
    const id = crypto.randomUUID();

    try {
      const rows = await this.prisma.$queryRaw<Array<{ count: number }>>`
        INSERT INTO "Marker" (id, "tenantId", key, count, "expiresAt", "createdAt", "updatedAt")
        VALUES (${id}, ${tenantId}, ${key}, 1, ${expiresAt}, ${now}, ${now})
        ON CONFLICT ("tenantId", key) DO UPDATE SET
          count = CASE
            WHEN "Marker"."expiresAt" IS NOT NULL AND "Marker"."expiresAt" < ${now} THEN 1
            ELSE "Marker".count + 1
          END,
          "expiresAt" = ${expiresAt},
          "updatedAt" = ${now}
        RETURNING count
      `;
      return Number(rows[0]?.count ?? 1);
    } catch (err) {
      logger.warn(
        { err, tenantId, key },
        '[MarkerStore] incrWithTtl DB error — fail open (returning 0)',
      );
      return 0;
    }
  }

  async exists(tenantId: string, key: string): Promise<boolean> {
    const now = new Date();

    try {
      const marker = await this.prisma.marker.findUnique({
        where: { tenantId_key: { tenantId, key } },
        select: { expiresAt: true },
      });

      if (!marker) return false;
      if (marker.expiresAt !== null && marker.expiresAt < now) return false;
      return true;
    } catch (err) {
      logger.warn(
        { err, tenantId, key },
        '[MarkerStore] exists DB error — fail open (returning false)',
      );
      return false;
    }
  }

  async delete(tenantId: string, key: string): Promise<void> {
    try {
      await this.prisma.marker.deleteMany({ where: { tenantId, key } });
    } catch (err) {
      logger.warn({ err, tenantId, key }, '[MarkerStore] delete DB error — suppressed');
    }
  }

  async purgeExpired(now: Date = new Date()): Promise<number> {
    try {
      // `expiresAt < now` excludes null (non-expiring) rows; index @@index([expiresAt]).
      const result = await this.prisma.marker.deleteMany({
        where: { expiresAt: { lt: now } },
      });
      return result.count;
    } catch (err) {
      logger.warn({ err }, '[MarkerStore] purgeExpired DB error — fail open (0)');
      return 0;
    }
  }
}
