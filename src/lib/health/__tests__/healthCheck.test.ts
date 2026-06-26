jest.mock('../../../database/prisma', () => ({
  prisma: {
    $queryRaw: jest.fn(),
    $queryRawUnsafe: jest.fn(),
  },
}));

jest.mock('../../redis', () => ({
  redisClient: {
    ping: jest.fn(),
  },
}));

jest.mock('../../transport', () => ({
  isBullMqTransport: jest.fn(() => true),
}));

import { checkReadiness } from '../healthCheck';
import { prisma } from '../../../database/prisma';
import { redisClient } from '../../redis';
import { isBullMqTransport } from '../../transport';

const mockQueryRaw = prisma.$queryRaw as jest.Mock;
const mockQueryRawUnsafe = prisma.$queryRawUnsafe as jest.Mock;
const mockPing = redisClient.ping as jest.Mock;
const mockIsBullMq = isBullMqTransport as jest.Mock;

describe('checkReadiness', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsBullMq.mockReturnValue(true); // default to bullmq (Redis required)
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('[HC-01] both ok → ready:true', async () => {
    mockQueryRaw.mockResolvedValue([{ '?column?': 1 }]);
    mockPing.mockResolvedValue('PONG');

    const result = await checkReadiness();

    expect(result).toEqual({ ready: true, checks: { postgres: true, redis: true } });
  });

  it('[HC-02] redis fails → ready:false, checks.redis:false', async () => {
    mockQueryRaw.mockResolvedValue([{ '?column?': 1 }]);
    mockPing.mockRejectedValue(new Error('Connection refused'));

    const result = await checkReadiness();

    expect(result.ready).toBe(false);
    expect(result.checks.postgres).toBe(true);
    expect(result.checks.redis).toBe(false);
  });

  it('[HC-03] postgres primary + fallback both fail → ready:false, checks.postgres:false', async () => {
    mockQueryRaw.mockRejectedValue(new Error('DB down'));
    mockQueryRawUnsafe.mockRejectedValue(new Error('DB down'));
    mockPing.mockResolvedValue('PONG');

    const result = await checkReadiness();

    expect(result.ready).toBe(false);
    expect(result.checks.postgres).toBe(false);
    expect(result.checks.redis).toBe(true);
  });

  it('[HC-04] postgres hangs past timeout → checks.postgres:false', async () => {
    mockQueryRaw.mockReturnValue(new Promise(() => {})); // never resolves — simulates hang
    mockPing.mockResolvedValue('PONG');

    // Use a very short real timeout so the test does not need fake timers
    const result = await checkReadiness(50);

    expect(result.ready).toBe(false);
    expect(result.checks.postgres).toBe(false);
    expect(result.checks.redis).toBe(true);
  }, 5000);

  // GCR-18 / T25 — under pubsub Redis is off the hot path and may be decommissioned,
  // so it must not gate readiness and must not even be pinged.
  it('[HC-05] pubsub + Redis unreachable → ready:true (Redis non-fatal, not pinged)', async () => {
    mockIsBullMq.mockReturnValue(false);
    mockQueryRaw.mockResolvedValue([{ '?column?': 1 }]);
    mockPing.mockRejectedValue(new Error('Connection refused'));

    const result = await checkReadiness();

    expect(result).toEqual({ ready: true, checks: { postgres: true, redis: true } });
    expect(mockPing).not.toHaveBeenCalled();
  });

  it('[HC-06] pubsub + postgres down → ready:false (postgres still gates)', async () => {
    mockIsBullMq.mockReturnValue(false);
    mockQueryRaw.mockRejectedValue(new Error('DB down'));
    mockQueryRawUnsafe.mockRejectedValue(new Error('DB down'));

    const result = await checkReadiness();

    expect(result.ready).toBe(false);
    expect(result.checks.postgres).toBe(false);
  });
});
