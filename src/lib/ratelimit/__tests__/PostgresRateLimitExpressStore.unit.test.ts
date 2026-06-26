export {};

import { PostgresRateLimitExpressStore } from '../PostgresRateLimitExpressStore';
import { IRateLimitStore } from '../IRateLimitStore';

function makeStore(tenantId = 't1') {
  const inner: jest.Mocked<IRateLimitStore> = {
    isAllowed: jest.fn(),
    increment: jest.fn(),
    purgeExpired: jest.fn(),
  };
  const store = new PostgresRateLimitExpressStore(inner, () => tenantId, 'loginrl:');
  return { store, inner };
}

describe('PostgresRateLimitExpressStore', () => {
  beforeEach(() => jest.clearAllMocks());

  it('[EXP-01] init() captures windowMs and increment converts it to seconds', async () => {
    const { store, inner } = makeStore();
    inner.increment.mockResolvedValue(1);

    store.init({ windowMs: 15 * 60 * 1000 } as any);
    await store.increment('user@x:tn');

    expect(inner.increment).toHaveBeenCalledWith('t1', 'loginrl:user@x:tn', 900);
  });

  it('[EXP-02] returns totalHits from the underlying store and a future resetTime', async () => {
    const { store, inner } = makeStore();
    inner.increment.mockResolvedValue(3);
    store.init({ windowMs: 60_000 } as any);

    const before = Date.now();
    const info = await store.increment('k');

    expect(info.totalHits).toBe(3);
    expect(info.resetTime).toBeInstanceOf(Date);
    expect((info.resetTime as Date).getTime()).toBeGreaterThanOrEqual(before);
  });

  it('[EXP-03] prefixes the key and resolves tenantId lazily per call', async () => {
    let tenant = 'tenant-A';
    const inner: jest.Mocked<IRateLimitStore> = {
      isAllowed: jest.fn(),
      increment: jest.fn().mockResolvedValue(1),
      purgeExpired: jest.fn(),
    };
    const store = new PostgresRateLimitExpressStore(inner, () => tenant, 'loginrl:');
    store.init({ windowMs: 1000 } as any);

    await store.increment('k1');
    tenant = 'tenant-B';
    await store.increment('k2');

    expect(inner.increment).toHaveBeenNthCalledWith(1, 'tenant-A', 'loginrl:k1', 1);
    expect(inner.increment).toHaveBeenNthCalledWith(2, 'tenant-B', 'loginrl:k2', 1);
  });

  it('[EXP-04] falls back to tenant-root when resolver returns empty', async () => {
    const inner: jest.Mocked<IRateLimitStore> = {
      isAllowed: jest.fn(),
      increment: jest.fn().mockResolvedValue(1),
      purgeExpired: jest.fn(),
    };
    const store = new PostgresRateLimitExpressStore(inner, () => '', 'loginrl:');
    store.init({ windowMs: 1000 } as any);

    await store.increment('k');

    expect(inner.increment).toHaveBeenCalledWith('tenant-root', 'loginrl:k', 1);
  });

  it('[EXP-05] decrement and resetKey are no-ops (no throw)', async () => {
    const { store } = makeStore();
    await expect(store.decrement('k')).resolves.toBeUndefined();
    await expect(store.resetKey('k')).resolves.toBeUndefined();
  });
});
