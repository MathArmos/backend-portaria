jest.mock('bullmq');

jest.mock('../lib/redis', () => ({
  __esModule: true,
  default: {},
  redisClient: {},
}));

jest.mock('../database/prisma', () => ({
  prisma: { $disconnect: jest.fn(), $queryRaw: jest.fn(), $queryRawUnsafe: jest.fn() },
}));

jest.mock('../lib/queues/WhatsAppQueue', () => ({
  __esModule: true,
  default: { add: jest.fn().mockResolvedValue(undefined) },
  WHATSAPP_QUEUE: 'whatsapp-messages',
}));

jest.mock('../modules/agent/factories/AgentFactory', () => ({
  conversationService: { processMessage: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('../modules/agent/review/factories/ReviewDispatchFactory', () => ({
  reviewDispatchService: { dispatch: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('../modules/message/factories/MessageFactory', () => ({
  messageRepository: { deleteExpired: jest.fn().mockResolvedValue(0) },
}));

jest.mock('../lib/queues/MessageRetentionHeartbeat', () => ({
  recordPurgeSuccess: jest.fn().mockResolvedValue(undefined),
  checkRetentionHeartbeatOnBoot: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../lib/shutdown', () => ({
  registerGracefulShutdown: jest.fn(),
}));

jest.mock('http', () => {
  const real = jest.requireActual<typeof import('http')>('http');
  const fakeServer = {
    listen: jest.fn().mockImplementation((_port: unknown, cb?: () => void) => {
      cb?.();
      return fakeServer;
    }),
    close: jest.fn().mockImplementation((cb?: () => void) => {
      cb?.();
    }),
  };
  return { ...real, createServer: jest.fn().mockReturnValue(fakeServer) };
});

import '../worker';
import { createServer } from 'http';

describe('worker entrypoint', () => {
  it('[WRK-01] imports without throwing', () => {
    expect(true).toBe(true);
  });

  it('[WRK-02] registers graceful shutdown with 4 closables', () => {
    const { registerGracefulShutdown } = require('../lib/shutdown') as {
      registerGracefulShutdown: jest.Mock;
    };
    expect(registerGracefulShutdown).toHaveBeenCalledTimes(1);
    const opts = registerGracefulShutdown.mock.calls[0][0] as { closables: unknown[] };
    expect(opts.closables).toHaveLength(4);
  });

  it('[WRK-03] creates HTTP server via http.createServer', () => {
    expect(createServer).toHaveBeenCalledTimes(1);
  });
});
