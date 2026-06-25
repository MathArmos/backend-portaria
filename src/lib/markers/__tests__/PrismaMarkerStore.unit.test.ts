export {};

jest.mock('../../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import { PrismaMarkerStore } from '../PrismaMarkerStore';

function makeStore() {
  const prisma = {
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
    marker: {
      findUnique: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const store = new PrismaMarkerStore(prisma as any);

  return { store, prisma };
}

describe('PrismaMarkerStore', () => {
  beforeEach(() => jest.clearAllMocks());

  // ── setIfAbsent ─────────────────────────────────────────────────────────────

  describe('setIfAbsent', () => {
    it('[MRK-01] returns true when DB reports 1 row affected (new entry)', async () => {
      const { store, prisma } = makeStore();
      prisma.$executeRaw.mockResolvedValue(1);

      const result = await store.setIfAbsent('t1', 'wamid:abc', 86400);

      expect(result).toBe(true);
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('[MRK-02] returns false when DB reports 0 rows affected (existing live entry)', async () => {
      const { store, prisma } = makeStore();
      prisma.$executeRaw.mockResolvedValue(0);

      const result = await store.setIfAbsent('t1', 'wamid:abc', 86400);

      expect(result).toBe(false);
    });

    it('[MRK-03] fail-open: returns true on DB error', async () => {
      const { store, prisma } = makeStore();
      prisma.$executeRaw.mockRejectedValue(new Error('DB down'));

      const result = await store.setIfAbsent('t1', 'wamid:abc', 86400);

      expect(result).toBe(true);
    });
  });

  // ── incrWithTtl ──────────────────────────────────────────────────────────────

  describe('incrWithTtl', () => {
    it('[MRK-04] returns count from DB on success', async () => {
      const { store, prisma } = makeStore();
      prisma.$queryRaw.mockResolvedValue([{ count: 3 }]);

      const result = await store.incrWithTtl('t1', 'requeue:wamid', 300);

      expect(result).toBe(3);
    });

    it('[MRK-05] returns 1 when DB returns empty rows', async () => {
      const { store, prisma } = makeStore();
      prisma.$queryRaw.mockResolvedValue([]);

      const result = await store.incrWithTtl('t1', 'requeue:wamid', 300);

      expect(result).toBe(1);
    });

    it('[MRK-06] fail-open: returns 0 on DB error', async () => {
      const { store, prisma } = makeStore();
      prisma.$queryRaw.mockRejectedValue(new Error('DB down'));

      const result = await store.incrWithTtl('t1', 'requeue:wamid', 300);

      expect(result).toBe(0);
    });
  });

  // ── exists ───────────────────────────────────────────────────────────────────

  describe('exists', () => {
    it('[MRK-07] returns true when marker found and not expired', async () => {
      const { store, prisma } = makeStore();
      prisma.marker.findUnique.mockResolvedValue({
        expiresAt: new Date(Date.now() + 60_000),
      });

      const result = await store.exists('t1', 'replied:wamid');

      expect(result).toBe(true);
    });

    it('[MRK-08] returns false when marker not found', async () => {
      const { store, prisma } = makeStore();
      prisma.marker.findUnique.mockResolvedValue(null);

      const result = await store.exists('t1', 'replied:wamid');

      expect(result).toBe(false);
    });

    it('[MRK-09] returns false when marker found but expired', async () => {
      const { store, prisma } = makeStore();
      prisma.marker.findUnique.mockResolvedValue({
        expiresAt: new Date(Date.now() - 1000),
      });

      const result = await store.exists('t1', 'replied:wamid');

      expect(result).toBe(false);
    });

    it('[MRK-10] returns true when expiresAt is null (no expiry)', async () => {
      const { store, prisma } = makeStore();
      prisma.marker.findUnique.mockResolvedValue({ expiresAt: null });

      const result = await store.exists('t1', 'some-key');

      expect(result).toBe(true);
    });

    it('[MRK-11] fail-open: returns false on DB error', async () => {
      const { store, prisma } = makeStore();
      prisma.marker.findUnique.mockRejectedValue(new Error('DB down'));

      const result = await store.exists('t1', 'replied:wamid');

      expect(result).toBe(false);
    });
  });

  // ── delete ───────────────────────────────────────────────────────────────────

  describe('delete', () => {
    it('[MRK-12] calls deleteMany with tenantId and key', async () => {
      const { store, prisma } = makeStore();
      prisma.marker.deleteMany.mockResolvedValue({ count: 1 });

      await store.delete('t1', 'replied:wamid');

      expect(prisma.marker.deleteMany).toHaveBeenCalledWith({
        where: { tenantId: 't1', key: 'replied:wamid' },
      });
    });

    it('[MRK-13] suppresses DB error (no throw)', async () => {
      const { store, prisma } = makeStore();
      prisma.marker.deleteMany.mockRejectedValue(new Error('DB down'));

      await expect(store.delete('t1', 'replied:wamid')).resolves.toBeUndefined();
    });
  });

  // ── purgeExpired (GCR-17 / T24) ────────────────────────────────────────────────

  describe('purgeExpired', () => {
    it('[MRK-14] deletes rows with expiresAt < now and returns the count', async () => {
      const { store, prisma } = makeStore();
      prisma.marker.deleteMany.mockResolvedValue({ count: 4 });
      const now = new Date('2026-06-25T00:00:00.000Z');

      const count = await store.purgeExpired(now);

      expect(count).toBe(4);
      expect(prisma.marker.deleteMany).toHaveBeenCalledWith({
        where: { expiresAt: { lt: now } },
      });
    });

    it('[MRK-15] fail-open: returns 0 on DB error', async () => {
      const { store, prisma } = makeStore();
      prisma.marker.deleteMany.mockRejectedValue(new Error('DB down'));

      await expect(store.purgeExpired()).resolves.toBe(0);
    });
  });
});
