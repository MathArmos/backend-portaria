// GCR-17 / T24 — the shared ephemeral-state TTL sweep. It must call each store's
// purgeExpired with the same cut-off, sum the deleted counts, and log them. The
// stores are mocked so this stays a unit test (no DB).

const markerPurge = jest.fn();
const rateLimitPurge = jest.fn();
const conversationStatePurge = jest.fn();

jest.mock('../../markers/PrismaMarkerStore', () => ({
  PrismaMarkerStore: jest.fn().mockImplementation(() => ({ purgeExpired: markerPurge })),
}));

jest.mock('../../ratelimit/PrismaRateLimitStore', () => ({
  PrismaRateLimitStore: jest.fn().mockImplementation(() => ({ purgeExpired: rateLimitPurge })),
}));

jest.mock('../../conversation-state/PrismaConversationStateStore', () => ({
  PrismaConversationStateStore: jest
    .fn()
    .mockImplementation(() => ({ purgeExpired: conversationStatePurge })),
}));

jest.mock('../../../database/prisma', () => ({ prisma: {} }));

jest.mock('../../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import { runStatePurge } from '../StateCleanupTask';

/* eslint-disable @typescript-eslint/no-require-imports */
const logger = require('../../logger').default;
/* eslint-enable @typescript-eslint/no-require-imports */

describe('runStatePurge (GCR-17 / T24)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('purges all three stores and sums the deleted counts', async () => {
    markerPurge.mockResolvedValue(2);
    rateLimitPurge.mockResolvedValue(5);
    conversationStatePurge.mockResolvedValue(3);

    const result = await runStatePurge();

    expect(result).toEqual({
      markers: 2,
      rateLimitHits: 5,
      conversationStates: 3,
      total: 10,
    });
  });

  it('passes the same cut-off Date to every store', async () => {
    markerPurge.mockResolvedValue(0);
    rateLimitPurge.mockResolvedValue(0);
    conversationStatePurge.mockResolvedValue(0);

    const now = new Date('2026-06-25T00:00:00.000Z');
    await runStatePurge(now);

    expect(markerPurge).toHaveBeenCalledWith(now);
    expect(rateLimitPurge).toHaveBeenCalledWith(now);
    expect(conversationStatePurge).toHaveBeenCalledWith(now);
  });

  it('logs the per-store and total counts for the monitor', async () => {
    markerPurge.mockResolvedValue(1);
    rateLimitPurge.mockResolvedValue(1);
    conversationStatePurge.mockResolvedValue(1);

    await runStatePurge();

    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ markers: 1, rateLimitHits: 1, conversationStates: 1, total: 3 }),
      expect.any(String),
    );
  });
});
