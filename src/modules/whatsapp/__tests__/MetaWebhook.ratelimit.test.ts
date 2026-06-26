/**
 * MetaWebhook Rate-Limit Tests
 * PROD-RL-01..06 + PROD-EDGE-01
 *
 * T20: the sliding window now lives in an IRateLimitStore (Postgres-backed in
 * prod). These tests exercise the SERVICE → store contract with a faithful
 * in-memory fake that reproduces the sliding-window semantics (count of
 * non-expired hits < maxHits → admit + record). The Prisma SQL itself is unit
 * tested separately in src/lib/ratelimit/__tests__/PrismaRateLimitStore.unit.test.ts.
 */

import MetaWebhookService from '../services/MetaWebhookService';
import { MetaWebhookPayload } from '../models/MetaDTOs';
import { BullMqPublisher } from '../../../lib/transport/BullMqPublisher';
import { IRateLimitStore } from '../../../lib/ratelimit/IRateLimitStore';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// ---------------------------------------------------------------------------
// In-memory IRateLimitStore fake — real sliding-window semantics, respects fake timers.
// ---------------------------------------------------------------------------

class FakeRateLimitStore implements IRateLimitStore {
  private hits = new Map<string, number[]>(); // `${tenantId}:${key}` -> expiry timestamps (ms)

  private live(k: string, now: number): number[] {
    const arr = (this.hits.get(k) ?? []).filter((exp) => exp > now);
    this.hits.set(k, arr);
    return arr;
  }

  async isAllowed(
    tenantId: string,
    key: string,
    maxHits: number,
    windowSeconds: number,
  ): Promise<boolean> {
    const now = Date.now();
    const k = `${tenantId}:${key}`;
    const arr = this.live(k, now);

    if (arr.length >= maxHits) return false;

    arr.push(now + windowSeconds * 1000);
    this.hits.set(k, arr);
    return true;
  }

  async increment(tenantId: string, key: string, windowSeconds: number): Promise<number> {
    const now = Date.now();
    const k = `${tenantId}:${key}`;
    const arr = this.live(k, now);
    arr.push(now + windowSeconds * 1000);
    this.hits.set(k, arr);
    return arr.length;
  }

  async purgeExpired(now: Date = new Date()): Promise<number> {
    const cutoff = now.getTime();
    let removed = 0;
    for (const [k, arr] of this.hits) {
      const live = arr.filter((exp) => exp > cutoff);
      removed += arr.length - live.length;
      this.hits.set(k, live);
    }
    return removed;
  }
}

// ---------------------------------------------------------------------------
// Env setup — MUST be done before the module-level parseInt in the service.
// ---------------------------------------------------------------------------

const RATE_MAX = 3;
const RATE_WINDOW_SEC = 60;

beforeAll(() => {
  process.env.RATE_LIMIT_MAX_MESSAGES = String(RATE_MAX);
  process.env.RATE_LIMIT_WINDOW_SECONDS = String(RATE_WINDOW_SEC);
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let msgCounter = 0;

function makePayload(phone: string): MetaWebhookPayload {
  msgCounter += 1;
  const wamid = `wamid-${phone}-${msgCounter}-${Math.random()}`;
  return {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'entry-1',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: {
                display_phone_number: '5500000000000',
                phone_number_id: 'phone-id-test',
              },
              messages: [
                {
                  from: phone,
                  id: wamid,
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  type: 'text',
                  text: { body: 'hello' },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

function makeService(rateLimitStore: IRateLimitStore) {
  const whatsAppQueue = { add: jest.fn().mockResolvedValue(undefined) } as any;
  const metaSenderService = { sendText: jest.fn().mockResolvedValue(undefined) } as any;
  // T18: markerStore handles wamid dedup; setIfAbsent always returns true (new)
  // so dedup never fires in these rate-limit tests.
  const markerStore = { setIfAbsent: jest.fn().mockResolvedValue(true) } as any;
  return {
    // T14: wrap the queue stub in BullMqPublisher; `whatsAppQueue.add` still
    // records each accepted enqueue, so rate-limit assertions are unchanged.
    service: new MetaWebhookService(
      markerStore,
      rateLimitStore,
      metaSenderService,
      new BullMqPublisher(whatsAppQueue, whatsAppQueue),
    ),
    whatsAppQueue,
    metaSenderService,
  };
}

// ---------------------------------------------------------------------------
// Shared timer setup
// ---------------------------------------------------------------------------

const FAKE_NOW = 1_700_000_000_000;

beforeEach(() => {
  jest.useFakeTimers({ now: FAKE_NOW });
  msgCounter = 0;
});

afterEach(() => {
  jest.useRealTimers();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('MetaWebhookService — Rate Limiting (sliding window)', () => {
  // PROD-RL-01: first 3 accepted, 4th blocked
  it('[PROD-RL-01] 3 messages within limit → enqueued; 4th → blocked and sendText called', async () => {
    const { service, whatsAppQueue, metaSenderService } = makeService(new FakeRateLimitStore());
    const phone = '5511111111111';

    for (let i = 0; i < RATE_MAX; i++) {
      await service.handleIncoming(makePayload(phone));
    }

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(RATE_MAX);
    expect(metaSenderService.sendText).not.toHaveBeenCalled();

    // 4th message — should be rate-limited
    await service.handleIncoming(makePayload(phone));

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(RATE_MAX); // still 3, no new add
    expect(metaSenderService.sendText).toHaveBeenCalledTimes(1);
    expect(metaSenderService.sendText).toHaveBeenCalledWith(
      phone,
      'Você enviou muitas mensagens em pouco tempo. Aguarde um momento antes de continuar.',
    );
  });

  // PROD-RL-02: after window passes, phone can send again
  it('[PROD-RL-02] after window expires, phone can send again', async () => {
    const { service, whatsAppQueue, metaSenderService } = makeService(new FakeRateLimitStore());
    const phone = '5511222222222';

    for (let i = 0; i < RATE_MAX; i++) {
      await service.handleIncoming(makePayload(phone));
    }
    expect(whatsAppQueue.add).toHaveBeenCalledTimes(RATE_MAX);

    // Advance time past the full window (61 s > 60 s window)
    jest.advanceTimersByTime(61_000);

    // Sliding window cleared old hits → new message accepted
    await service.handleIncoming(makePayload(phone));

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(RATE_MAX + 1);
    expect(metaSenderService.sendText).not.toHaveBeenCalled();
  });

  // PROD-RL-03: two different phones have independent counters
  it('[PROD-RL-03] two different phones have independent counters', async () => {
    const { service, whatsAppQueue, metaSenderService } = makeService(new FakeRateLimitStore());
    const phoneA = '5511111111111';
    const phoneB = '5522222222222';

    for (let i = 0; i < RATE_MAX; i++) {
      await service.handleIncoming(makePayload(phoneA));
      await service.handleIncoming(makePayload(phoneB));
    }

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(RATE_MAX * 2);
    expect(metaSenderService.sendText).not.toHaveBeenCalled();
  });

  // PROD-RL-04: the service consults the store with the env-driven window seconds + key
  it('[PROD-RL-04] service calls store.isAllowed with the per-phone key and env window', async () => {
    const store = new FakeRateLimitStore();
    const isAllowedSpy = jest.spyOn(store, 'isAllowed');
    const { service } = makeService(store);
    const phone = '5511333333333';

    await service.handleIncoming(makePayload(phone));

    expect(isAllowedSpy).toHaveBeenCalledTimes(1);
    const [, key, maxHits, windowSeconds] = isAllowedSpy.mock.calls[0];
    expect(key).toBe(`rate:phone:${phone}`);
    expect(maxHits).toBe(RATE_MAX);
    expect(windowSeconds).toBe(RATE_WINDOW_SEC);
  });

  // PROD-RL-05: empty store reinitializes window without error
  it('[PROD-RL-05] empty store admits the first message cleanly', async () => {
    const { service, whatsAppQueue } = makeService(new FakeRateLimitStore());
    const phone = '5511444444444';

    await expect(service.handleIncoming(makePayload(phone))).resolves.not.toThrow();
    expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);

    await expect(service.handleIncoming(makePayload(phone))).resolves.not.toThrow();
    expect(whatsAppQueue.add).toHaveBeenCalledTimes(2);
  });

  // PROD-RL-06: env vars govern the limit — no hardcoded numbers
  it('[PROD-RL-06] limit is driven by RATE_LIMIT_MAX_MESSAGES env var', async () => {
    const { service, whatsAppQueue, metaSenderService } = makeService(new FakeRateLimitStore());
    const phone = '5511555555555';

    for (let i = 0; i < Number(process.env.RATE_LIMIT_MAX_MESSAGES); i++) {
      await service.handleIncoming(makePayload(phone));
    }

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(Number(process.env.RATE_LIMIT_MAX_MESSAGES));

    // One more — must be blocked
    await service.handleIncoming(makePayload(phone));
    expect(metaSenderService.sendText).toHaveBeenCalledTimes(1);

    expect(Number(process.env.RATE_LIMIT_MAX_MESSAGES)).toBe(RATE_MAX);
  });

  // PROD-EDGE-01: store.isAllowed rejects → service fails open (no throw, message enqueued)
  it('[PROD-EDGE-01] store.isAllowed throws → fail-open: no throw and message enqueued', async () => {
    const store = new FakeRateLimitStore();
    jest.spyOn(store, 'isAllowed').mockRejectedValueOnce(new Error('DB connection lost'));
    const { service, whatsAppQueue } = makeService(store);
    const phone = '5511666666666';

    await expect(service.handleIncoming(makePayload(phone))).resolves.not.toThrow();

    // Fail-open: message should be accepted (enqueued)
    expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);
  });
});
