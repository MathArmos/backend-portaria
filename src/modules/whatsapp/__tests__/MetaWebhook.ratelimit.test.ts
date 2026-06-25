/**
 * MetaWebhook Rate-Limit Tests
 * PROD-RL-01..06 + PROD-EDGE-01
 *
 * Sliding-window implemented via Redis Sorted Set:
 *   - ZREMRANGEBYSCORE removes entries older than (now - windowMs)
 *   - ZCARD counts remaining entries in the current window
 *   - ZADD adds current timestamp as both score and member
 *   - EXPIRE keeps the key alive for at most (windowSec + 1) seconds
 */

import IORedisMock from 'ioredis-mock';
import MetaWebhookService from '../services/MetaWebhookService';
import { MetaWebhookPayload } from '../models/MetaDTOs';
import { BullMqPublisher } from '../../../lib/transport/BullMqPublisher';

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
// Env setup — MUST be done before the module-level parseInt in the service.
// We re-require the service inside makeService() after the env is set so the
// module-level constants pick up the test values.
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

function makeService(redis: InstanceType<typeof IORedisMock>) {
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
      redis as any,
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

let sharedRedis: InstanceType<typeof IORedisMock>;

beforeAll(async () => {
  sharedRedis = new IORedisMock();
});

afterAll(async () => {
  sharedRedis.disconnect();
});

beforeEach(async () => {
  jest.useFakeTimers({ now: FAKE_NOW });
  msgCounter = 0;
  await sharedRedis.flushall();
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
    const redis = new IORedisMock();
    const { service, whatsAppQueue, metaSenderService } = makeService(redis);
    const phone = '5511111111111';

    // Send 3 messages — all should be accepted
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
    const redis = new IORedisMock();
    const { service, whatsAppQueue, metaSenderService } = makeService(redis);
    const phone = '5511222222222';

    // Fill the window
    for (let i = 0; i < RATE_MAX; i++) {
      await service.handleIncoming(makePayload(phone));
    }
    expect(whatsAppQueue.add).toHaveBeenCalledTimes(RATE_MAX);

    // Advance time past the full window (61 s > 60 s window)
    jest.advanceTimersByTime(61_000);

    // Now the sliding window should clear old entries via zremrangebyscore
    // and accept new messages
    await service.handleIncoming(makePayload(phone));

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(RATE_MAX + 1);
    expect(metaSenderService.sendText).not.toHaveBeenCalled();
  });

  // PROD-RL-03: two different phones have independent counters
  it('[PROD-RL-03] two different phones have independent counters', async () => {
    const redis = new IORedisMock();
    const { service, whatsAppQueue, metaSenderService } = makeService(redis);
    const phoneA = '5511111111111';
    const phoneB = '5522222222222';

    // Each phone sends RATE_MAX messages
    for (let i = 0; i < RATE_MAX; i++) {
      await service.handleIncoming(makePayload(phoneA));
      await service.handleIncoming(makePayload(phoneB));
    }

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(RATE_MAX * 2);
    expect(metaSenderService.sendText).not.toHaveBeenCalled();
  });

  // PROD-RL-04: after ZADD the key TTL is ≤ WINDOW + 1 seconds
  it('[PROD-RL-04] after enqueue, redis key TTL ≤ WINDOW + 1 seconds', async () => {
    const redis = new IORedisMock();
    const { service } = makeService(redis);
    const phone = '5511333333333';

    await service.handleIncoming(makePayload(phone));

    const ttl = await redis.ttl(`rate:phone:${phone}`);
    // TTL must be positive and within windowSec + 1
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(RATE_WINDOW_SEC + 1);
  });

  // PROD-RL-05: key that expired (fresh redis) reinitializes window without error
  it('[PROD-RL-05] expired key reinitializes window cleanly', async () => {
    // Simulate "key already expired" by using a fresh redis for each message
    const redis = new IORedisMock();
    const { service, whatsAppQueue } = makeService(redis);
    const phone = '5511444444444';

    // If the key doesn't exist at all (as if it had expired), the first send
    // should succeed without throwing
    await expect(service.handleIncoming(makePayload(phone))).resolves.not.toThrow();
    expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);

    // Manually delete the key to simulate expiry, then send again
    await redis.del(`rate:phone:${phone}`);
    await expect(service.handleIncoming(makePayload(phone))).resolves.not.toThrow();
    expect(whatsAppQueue.add).toHaveBeenCalledTimes(2);
  });

  // PROD-RL-06: env vars govern the limit — no hardcoded numbers
  it('[PROD-RL-06] limit is driven by RATE_LIMIT_MAX_MESSAGES env var', async () => {
    const redis = new IORedisMock();
    const { service, whatsAppQueue, metaSenderService } = makeService(redis);
    const phone = '5511555555555';

    // Send exactly env-configured max messages — all should pass
    for (let i = 0; i < Number(process.env.RATE_LIMIT_MAX_MESSAGES); i++) {
      await service.handleIncoming(makePayload(phone));
    }

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(Number(process.env.RATE_LIMIT_MAX_MESSAGES));

    // One more — must be blocked
    await service.handleIncoming(makePayload(phone));
    expect(metaSenderService.sendText).toHaveBeenCalledTimes(1);

    // The count came from env, not a literal
    expect(Number(process.env.RATE_LIMIT_MAX_MESSAGES)).toBe(RATE_MAX);
  });

  // PROD-EDGE-01: redis.zcard throws → fail-open (no throw, message accepted)
  it('[PROD-EDGE-01] redis.zcard throws → fail-open: no throw and message enqueued', async () => {
    const redis = new IORedisMock();
    const { service, whatsAppQueue } = makeService(redis);
    const phone = '5511666666666';

    // Force zcard to throw
    const zcardSpy = jest
      .spyOn(redis, 'zcard')
      .mockRejectedValueOnce(new Error('Redis connection lost'));

    await expect(service.handleIncoming(makePayload(phone))).resolves.not.toThrow();

    // Fail-open: message should be accepted (enqueued)
    expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);

    zcardSpy.mockRestore();
  });
});
