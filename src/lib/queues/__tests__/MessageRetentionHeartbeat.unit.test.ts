jest.mock('../../redis', () => ({
  __esModule: true,
  default: { get: jest.fn(), set: jest.fn() },
}));

jest.mock('../../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import {
  recordPurgeSuccess,
  checkRetentionHeartbeatOnBoot,
  RETENTION_HEARTBEAT_KEY,
  RETENTION_STALE_THRESHOLD_MS,
} from '../MessageRetentionHeartbeat';

const redis = require('../../redis').default as { get: jest.Mock; set: jest.Mock };
const logger = require('../../logger').default as { info: jest.Mock; warn: jest.Mock; error: jest.Mock };

describe('MessageRetentionHeartbeat', () => {

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('recordPurgeSuccess', () => {

    it('[T7-a] grava heartbeat no Redis com a key, deletedCount no payload e TTL via EX', async () => {

      const now = 1_700_000_000_000;

      await recordPurgeSuccess(5, now);

      expect(redis.set).toHaveBeenCalledTimes(1);
      const [key, payload, exFlag, ttl] = redis.set.mock.calls[0];
      expect(key).toBe(RETENTION_HEARTBEAT_KEY);
      expect(JSON.parse(payload)).toEqual({ ts: now, deletedCount: 5 });
      expect(exFlag).toBe('EX');
      expect(ttl).toBeGreaterThan(0);
    });
  });

  describe('checkRetentionHeartbeatOnBoot', () => {

    it('[T7-b] heartbeat vencido (> threshold) → logger.error com LGPD_RETENTION_STALE', async () => {

      const now = 1_700_000_000_000;
      const staleTs = now - RETENTION_STALE_THRESHOLD_MS - 1;
      redis.get.mockResolvedValue(JSON.stringify({ ts: staleTs, deletedCount: 3 }));

      await checkRetentionHeartbeatOnBoot(now);

      expect(logger.error).toHaveBeenCalledWith(
        expect.objectContaining({ alert: 'LGPD_RETENTION_STALE' }),
        expect.any(String),
      );
    });

    it('[T7-c] heartbeat ausente → logger.warn com LGPD_RETENTION_NO_HEARTBEAT', async () => {

      redis.get.mockResolvedValue(null);

      await checkRetentionHeartbeatOnBoot();

      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ alert: 'LGPD_RETENTION_NO_HEARTBEAT' }),
        expect.any(String),
      );
    });

    it('[T7-d] heartbeat fresco → logger.info (saudável), sem error/warn', async () => {

      const now = 1_700_000_000_000;
      redis.get.mockResolvedValue(JSON.stringify({ ts: now - 1000, deletedCount: 7 }));

      await checkRetentionHeartbeatOnBoot(now);

      expect(logger.info).toHaveBeenCalledWith(
        expect.objectContaining({ lastSuccessTs: expect.any(String) }),
        expect.any(String),
      );
      expect(logger.error).not.toHaveBeenCalled();
      expect(logger.warn).not.toHaveBeenCalled();
    });

    it('[T7-e] erro do Redis é engolido — não lança e loga LGPD_RETENTION_HEARTBEAT_CHECK_FAILED', async () => {

      redis.get.mockRejectedValue(new Error('redis down'));

      await expect(checkRetentionHeartbeatOnBoot()).resolves.toBeUndefined();

      expect(logger.error).toHaveBeenCalledWith(
        expect.objectContaining({ alert: 'LGPD_RETENTION_HEARTBEAT_CHECK_FAILED' }),
        expect.any(String),
      );
    });
  });
});
