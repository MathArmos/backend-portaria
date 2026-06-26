export {};

jest.mock('../../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import { PrismaRateLimitStore } from '../PrismaRateLimitStore';

function makeStore() {
  const prisma = {
    $executeRaw: jest.fn(),
    rateLimitHit: {
      create: jest.fn(),
      count: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const store = new PrismaRateLimitStore(prisma as any);

  return { store, prisma };
}

describe('PrismaRateLimitStore', () => {
  beforeEach(() => jest.clearAllMocks());

  // ── isAllowed ─────────────────────────────────────────────────────────────────

  describe('isAllowed', () => {
    it('[RL-01] returns true when the conditional insert writes 1 row (under limit)', async () => {
      const { store, prisma } = makeStore();
      prisma.$executeRaw.mockResolvedValue(1);

      const result = await store.isAllowed('t1', 'rate:phone:55119', 20, 60);

      expect(result).toBe(true);
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('[RL-02] returns false when the insert writes 0 rows (at/over limit)', async () => {
      const { store, prisma } = makeStore();
      prisma.$executeRaw.mockResolvedValue(0);

      const result = await store.isAllowed('t1', 'rate:phone:55119', 20, 60);

      expect(result).toBe(false);
    });

    it('[RL-03] fail-open: returns true on DB error', async () => {
      const { store, prisma } = makeStore();
      prisma.$executeRaw.mockRejectedValue(new Error('DB down'));

      const result = await store.isAllowed('t1', 'rate:phone:55119', 20, 60);

      expect(result).toBe(true);
    });

    it('[RL-04] does not call create() — admission is a single atomic statement', async () => {
      const { store, prisma } = makeStore();
      prisma.$executeRaw.mockResolvedValue(1);

      await store.isAllowed('t1', 'rate:phone:55119', 20, 60);

      expect(prisma.rateLimitHit.create).not.toHaveBeenCalled();
    });
  });

  // ── increment ──────────────────────────────────────────────────────────────────

  describe('increment', () => {
    it('[RL-05] records a hit then returns the live-hit count', async () => {
      const { store, prisma } = makeStore();
      prisma.rateLimitHit.create.mockResolvedValue({ id: 'x' });
      prisma.rateLimitHit.count.mockResolvedValue(4);

      const result = await store.increment('t1', 'loginrl:user@x:tn', 900);

      expect(result).toBe(4);
      expect(prisma.rateLimitHit.create).toHaveBeenCalledTimes(1);
      const createArg = prisma.rateLimitHit.create.mock.calls[0][0];
      expect(createArg.data.tenantId).toBe('t1');
      expect(createArg.data.bucket).toBe('loginrl:user@x:tn');
    });

    it('[RL-06] counts only non-expired hits (expiresAt > now)', async () => {
      const { store, prisma } = makeStore();
      prisma.rateLimitHit.create.mockResolvedValue({ id: 'x' });
      prisma.rateLimitHit.count.mockResolvedValue(1);

      await store.increment('t1', 'loginrl:user@x:tn', 900);

      const countArg = prisma.rateLimitHit.count.mock.calls[0][0];
      expect(countArg.where.tenantId).toBe('t1');
      expect(countArg.where.bucket).toBe('loginrl:user@x:tn');
      expect(countArg.where.expiresAt).toHaveProperty('gt');
    });

    it('[RL-07] fail-open: returns 0 on DB error', async () => {
      const { store, prisma } = makeStore();
      prisma.rateLimitHit.create.mockRejectedValue(new Error('DB down'));

      const result = await store.increment('t1', 'loginrl:user@x:tn', 900);

      expect(result).toBe(0);
    });
  });

  // ── purgeExpired (GCR-17 / T24) ────────────────────────────────────────────────

  describe('purgeExpired', () => {
    it('[RL-08] deletes hits with expiresAt < now and returns the count', async () => {
      const { store, prisma } = makeStore();
      prisma.rateLimitHit.deleteMany.mockResolvedValue({ count: 9 });
      const now = new Date('2026-06-25T00:00:00.000Z');

      const count = await store.purgeExpired(now);

      expect(count).toBe(9);
      expect(prisma.rateLimitHit.deleteMany).toHaveBeenCalledWith({
        where: { expiresAt: { lt: now } },
      });
    });

    it('[RL-09] fail-open: returns 0 on DB error', async () => {
      const { store, prisma } = makeStore();
      prisma.rateLimitHit.deleteMany.mockRejectedValue(new Error('DB down'));

      await expect(store.purgeExpired()).resolves.toBe(0);
    });
  });
});
