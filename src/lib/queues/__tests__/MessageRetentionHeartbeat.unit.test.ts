jest.mock('../../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// Avoid importing the real Prisma client (and its singleton) in unit tests.
jest.mock('../../../database/prisma', () => ({ prisma: {} }));

import {
  recordPurgeSuccess,
  checkRetentionHeartbeatOnBoot,
  RETENTION_HEARTBEAT_KEY,
  RETENTION_STALE_THRESHOLD_MS,
} from '../MessageRetentionHeartbeat';
import { IConversationStateStore } from '../../conversation-state/IConversationStateStore';

const logger = require('../../logger').default as {
  info: jest.Mock;
  warn: jest.Mock;
  error: jest.Mock;
};

function makeStateStore(): jest.Mocked<IConversationStateStore> {
  return {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    exists: jest.fn().mockResolvedValue(false),
    purgeExpired: jest.fn().mockResolvedValue(0),
  };
}

describe('MessageRetentionHeartbeat', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('recordPurgeSuccess', () => {
    it('[T7-a] grava heartbeat no stateStore com a key, deletedCount no payload e TTL', async () => {
      const now = 1_700_000_000_000;
      const store = makeStateStore();

      await recordPurgeSuccess(5, now, store);

      expect(store.set).toHaveBeenCalledTimes(1);
      const [tenantId, key, payload, ttl] = store.set.mock.calls[0];
      expect(typeof tenantId).toBe('string');
      expect(key).toBe(RETENTION_HEARTBEAT_KEY);
      expect(JSON.parse(payload as string)).toEqual({ ts: now, deletedCount: 5 });
      expect(ttl).toBeGreaterThan(0);
    });
  });

  describe('checkRetentionHeartbeatOnBoot', () => {
    it('[T7-b] heartbeat vencido (> threshold) → logger.error com LGPD_RETENTION_STALE', async () => {
      const now = 1_700_000_000_000;
      const staleTs = now - RETENTION_STALE_THRESHOLD_MS - 1;
      const store = makeStateStore();
      store.get.mockResolvedValue(JSON.stringify({ ts: staleTs, deletedCount: 3 }));

      await checkRetentionHeartbeatOnBoot(now, store);

      expect(logger.error).toHaveBeenCalledWith(
        expect.objectContaining({ alert: 'LGPD_RETENTION_STALE' }),
        expect.any(String),
      );
    });

    it('[T7-c] heartbeat ausente → logger.warn com LGPD_RETENTION_NO_HEARTBEAT', async () => {
      const store = makeStateStore();
      store.get.mockResolvedValue(null);

      await checkRetentionHeartbeatOnBoot(undefined, store);

      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ alert: 'LGPD_RETENTION_NO_HEARTBEAT' }),
        expect.any(String),
      );
    });

    it('[T7-d] heartbeat fresco → logger.info (saudável), sem error/warn', async () => {
      const now = 1_700_000_000_000;
      const store = makeStateStore();
      store.get.mockResolvedValue(JSON.stringify({ ts: now - 1000, deletedCount: 7 }));

      await checkRetentionHeartbeatOnBoot(now, store);

      expect(logger.info).toHaveBeenCalledWith(
        expect.objectContaining({ lastSuccessTs: expect.any(String) }),
        expect.any(String),
      );
      expect(logger.error).not.toHaveBeenCalled();
      expect(logger.warn).not.toHaveBeenCalled();
    });

    it('[T7-e] erro do store é engolido — não lança e loga LGPD_RETENTION_HEARTBEAT_CHECK_FAILED', async () => {
      const store = makeStateStore();
      store.get.mockRejectedValue(new Error('db down'));

      await expect(checkRetentionHeartbeatOnBoot(undefined, store)).resolves.toBeUndefined();

      expect(logger.error).toHaveBeenCalledWith(
        expect.objectContaining({ alert: 'LGPD_RETENTION_HEARTBEAT_CHECK_FAILED' }),
        expect.any(String),
      );
    });
  });
});
