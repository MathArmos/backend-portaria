jest.mock('../../../modules/message/factories/MessageFactory', () => ({
  messageRepository: { deleteExpired: jest.fn() },
}));

jest.mock('../MessageRetentionHeartbeat', () => ({
  recordPurgeSuccess: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../StateCleanupTask', () => ({
  runStatePurge: jest.fn().mockResolvedValue({
    markers: 0,
    rateLimitHits: 0,
    conversationStates: 0,
    total: 0,
  }),
}));

jest.mock('../../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import { runRetentionPurge } from '../MessageRetentionTask';

/* eslint-disable @typescript-eslint/no-require-imports */
const { messageRepository } = require('../../../modules/message/factories/MessageFactory');
const { recordPurgeSuccess } = require('../MessageRetentionHeartbeat');
const { runStatePurge } = require('../StateCleanupTask');
const logger = require('../../logger').default;
/* eslint-enable @typescript-eslint/no-require-imports */

// GCR-10 / T15 — the shared retention purge unit that both transports invoke
// (BullMQ repeat worker + /push/retention Scheduler). The purge must run, the
// success heartbeat must follow it, and a failure must NOT record success (so
// the staleness monitor can still alert).
describe('runRetentionPurge (GCR-10 / T15)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('deletes expired messages then records the heartbeat with the deleted count', async () => {
    (messageRepository.deleteExpired as jest.Mock).mockResolvedValue(7);

    const count = await runRetentionPurge();

    expect(messageRepository.deleteExpired).toHaveBeenCalledTimes(1);
    expect(recordPurgeSuccess).toHaveBeenCalledWith(7);
    expect(count).toBe(7);
  });

  it('records the heartbeat AFTER the purge resolves (LGPD ordering)', async () => {
    const order: string[] = [];

    (messageRepository.deleteExpired as jest.Mock).mockImplementation(async () => {
      order.push('purge');
      return 3;
    });
    (recordPurgeSuccess as jest.Mock).mockImplementation(async () => {
      order.push('heartbeat');
    });

    await runRetentionPurge();

    expect(order).toEqual(['purge', 'heartbeat']);
  });

  it('logs the deleted count for the retention monitor', async () => {
    (messageRepository.deleteExpired as jest.Mock).mockResolvedValue(2);

    await runRetentionPurge();

    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ deletedCount: 2 }),
      expect.any(String),
    );
  });

  it('propagates a purge failure and does NOT record a success heartbeat', async () => {
    (messageRepository.deleteExpired as jest.Mock).mockRejectedValue(new Error('db down'));

    await expect(runRetentionPurge()).rejects.toThrow('db down');
    expect(recordPurgeSuccess).not.toHaveBeenCalled();
  });

  // GCR-17 / T24 — the ephemeral-state TTL sweep piggybacks on the same cycle but
  // must run AFTER the LGPD message purge + heartbeat so it can never delay or
  // mask the message-retention guarantee.
  it('runs the state TTL sweep AFTER the LGPD heartbeat', async () => {
    const order: string[] = [];

    (messageRepository.deleteExpired as jest.Mock).mockResolvedValue(1);
    (recordPurgeSuccess as jest.Mock).mockImplementation(async () => {
      order.push('heartbeat');
    });
    (runStatePurge as jest.Mock).mockImplementation(async () => {
      order.push('state-purge');
      return { markers: 0, rateLimitHits: 0, conversationStates: 0, total: 0 };
    });

    await runRetentionPurge();

    expect(order).toEqual(['heartbeat', 'state-purge']);
  });
});
