export {};

jest.mock('../../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import { PrismaConversationStateStore } from '../PrismaConversationStateStore';

function makeStore() {
  const prisma = {
    conversationState: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const store = new PrismaConversationStateStore(prisma as any);
  return { store, prisma };
}

describe('PrismaConversationStateStore', () => {
  beforeEach(() => jest.clearAllMocks());

  // ── key → scope/key split ──────────────────────────────────────────────────────

  describe('scope/key split', () => {
    it('[CS-01] splits the flat key on the first colon', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.upsert.mockResolvedValue({});

      await store.set('t1', 'collection:control:sess1', '{}', 100);

      const arg = prisma.conversationState.upsert.mock.calls[0][0];
      expect(arg.where.tenantId_scope_key).toEqual({
        tenantId: 't1',
        scope: 'collection',
        key: 'control:sess1',
      });
    });

    it('[CS-02] uses scope "default" when there is no colon', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.findUnique.mockResolvedValue(null);

      await store.get('t1', 'plainkey');

      const arg = prisma.conversationState.findUnique.mock.calls[0][0];
      expect(arg.where.tenantId_scope_key).toEqual({
        tenantId: 't1',
        scope: 'default',
        key: 'plainkey',
      });
    });
  });

  // ── get ──────────────────────────────────────────────────────────────────────

  describe('get', () => {
    it('[CS-03] returns the value when present and not expired', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.findUnique.mockResolvedValue({
        value: 'hello',
        expiresAt: new Date(Date.now() + 60_000),
      });

      expect(await store.get('t1', 'session:55:last_message')).toBe('hello');
    });

    it('[CS-04] returns null when absent', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.findUnique.mockResolvedValue(null);

      expect(await store.get('t1', 'review:attempts:s1')).toBeNull();
    });

    it('[CS-05] returns null when expired', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.findUnique.mockResolvedValue({
        value: 'old',
        expiresAt: new Date(Date.now() - 1000),
      });

      expect(await store.get('t1', 'review:attempts:s1')).toBeNull();
    });

    it('[CS-06] returns the value when expiresAt is null (no TTL)', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.findUnique.mockResolvedValue({ value: 'v', expiresAt: null });

      expect(await store.get('t1', 'msg-retention:last-success')).toBe('v');
    });

    it('[CS-07] fail-open: returns null on DB error', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.findUnique.mockRejectedValue(new Error('DB down'));

      expect(await store.get('t1', 'session:55:last_message')).toBeNull();
    });
  });

  // ── set ──────────────────────────────────────────────────────────────────────

  describe('set', () => {
    it('[CS-08] upserts with expiresAt when ttlSeconds given', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.upsert.mockResolvedValue({});

      const before = Date.now();
      await store.set('t1', 'session:55:last_message', '123', 86400);

      const arg = prisma.conversationState.upsert.mock.calls[0][0];
      expect(arg.create.value).toBe('123');
      expect(arg.update.value).toBe('123');
      expect(arg.create.expiresAt.getTime()).toBeGreaterThan(before);
    });

    it('[CS-09] upserts with null expiresAt when ttl omitted', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.upsert.mockResolvedValue({});

      await store.set('t1', 'msg-retention:last-success', '{}');

      const arg = prisma.conversationState.upsert.mock.calls[0][0];
      expect(arg.create.expiresAt).toBeNull();
      expect(arg.update.expiresAt).toBeNull();
    });

    it('[CS-10] suppresses DB error (no throw)', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.upsert.mockRejectedValue(new Error('DB down'));

      await expect(store.set('t1', 'k:1', 'v', 10)).resolves.toBeUndefined();
    });
  });

  // ── delete ─────────────────────────────────────────────────────────────────────

  describe('delete', () => {
    it('[CS-11] deleteMany with split scope/key', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.deleteMany.mockResolvedValue({ count: 1 });

      await store.delete('t1', 'collection:tag:s1');

      expect(prisma.conversationState.deleteMany).toHaveBeenCalledWith({
        where: { tenantId: 't1', scope: 'collection', key: 'tag:s1' },
      });
    });

    it('[CS-12] suppresses DB error (no throw)', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.deleteMany.mockRejectedValue(new Error('DB down'));

      await expect(store.delete('t1', 'k:1')).resolves.toBeUndefined();
    });
  });

  // ── exists ─────────────────────────────────────────────────────────────────────

  describe('exists', () => {
    it('[CS-13] true when get returns a value', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.findUnique.mockResolvedValue({ value: '1', expiresAt: null });

      expect(await store.exists('t1', 'collection:control:s1')).toBe(true);
    });

    it('[CS-14] false when get returns null', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.findUnique.mockResolvedValue(null);

      expect(await store.exists('t1', 'collection:control:s1:done')).toBe(false);
    });
  });

  // ── purgeExpired (GCR-17 / T24) ────────────────────────────────────────────────

  describe('purgeExpired', () => {
    it('[CS-15] deletes rows with expiresAt < now and returns the count', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.deleteMany.mockResolvedValue({ count: 6 });
      const now = new Date('2026-06-25T00:00:00.000Z');

      const count = await store.purgeExpired(now);

      expect(count).toBe(6);
      expect(prisma.conversationState.deleteMany).toHaveBeenCalledWith({
        where: { expiresAt: { lt: now } },
      });
    });

    it('[CS-16] fail-open: returns 0 on DB error', async () => {
      const { store, prisma } = makeStore();
      prisma.conversationState.deleteMany.mockRejectedValue(new Error('DB down'));

      await expect(store.purgeExpired()).resolves.toBe(0);
    });
  });
});
