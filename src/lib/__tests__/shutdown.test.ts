jest.mock('../redis', () => ({
  __esModule: true,
  default: { quit: jest.fn() },
}));

jest.mock('../../database/prisma', () => ({
  prisma: { $disconnect: jest.fn() },
}));

jest.mock('../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
}));

import type { Server } from 'http';
import { registerGracefulShutdown, _resetShutdownState } from '../shutdown';
import type { Closable } from '../shutdown';
import redisConnection from '../redis';
import { prisma } from '../../database/prisma';

const mockQuit = redisConnection.quit as jest.Mock;
const mockDisconnect = prisma.$disconnect as jest.Mock;

function makeServer(callsCallback = true): Server {
  return {
    close: jest.fn((cb?: (err?: Error) => void) => {
      if (callsCallback) cb?.();
    }),
  } as unknown as Server;
}

function lastSIGTERM(): () => Promise<void> {
  const listeners = process.listeners('SIGTERM') as Function[];
  return listeners[listeners.length - 1] as () => Promise<void>;
}

describe('registerGracefulShutdown', () => {
  let exitSpy: jest.SpyInstance;

  beforeEach(() => {
    _resetShutdownState();
    jest.clearAllMocks();
    mockQuit.mockResolvedValue(undefined);
    mockDisconnect.mockResolvedValue(undefined);
    exitSpy = jest.spyOn(process, 'exit').mockImplementation((() => undefined) as any);
  });

  afterEach(() => {
    process.removeAllListeners('SIGTERM');
    process.removeAllListeners('SIGINT');
    exitSpy.mockRestore();
    jest.useRealTimers();
  });

  it('[SHD-01] closes server → closables in order → redis → prisma → exit(0)', async () => {
    const calls: string[] = [];

    const server = makeServer();
    (server.close as jest.Mock).mockImplementation((cb?: Function) => {
      calls.push('server');
      cb?.();
    });

    const c1: Closable = {
      close: jest.fn(async () => {
        calls.push('c1');
      }),
    };
    const c2: Closable = {
      close: jest.fn(async () => {
        calls.push('c2');
      }),
    };
    mockQuit.mockImplementation(async () => {
      calls.push('redis');
    });
    mockDisconnect.mockImplementation(async () => {
      calls.push('prisma');
    });
    exitSpy.mockImplementation((code?: number) => {
      calls.push(`exit:${code}`);
    });

    registerGracefulShutdown({ httpServer: server, closables: [c1, c2] });
    await lastSIGTERM()();

    expect(calls).toEqual(['server', 'c1', 'c2', 'redis', 'prisma', 'exit:0']);
  });

  it('[SHD-02] second signal is ignored — shutdown runs only once', async () => {
    const server = makeServer();

    registerGracefulShutdown({ httpServer: server });
    const handler = lastSIGTERM();

    await handler();
    await handler();

    expect(server.close).toHaveBeenCalledTimes(1);
    expect(mockQuit).toHaveBeenCalledTimes(1);
    expect(exitSpy).toHaveBeenCalledTimes(1);
    expect(exitSpy).toHaveBeenCalledWith(0);
  });

  it('[SHD-03] timeout guard forces exit(1) when server hangs', () => {
    jest.useFakeTimers();

    const server = makeServer(false); // close never calls callback

    registerGracefulShutdown({ httpServer: server, timeoutMs: 500 });
    lastSIGTERM()(); // intentionally not awaited — will hang at server.close

    jest.advanceTimersByTime(501);

    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('[SHD-04] SIGINT also triggers shutdown and exits 0', async () => {
    const server = makeServer();

    registerGracefulShutdown({ httpServer: server });

    const handler = (process.listeners('SIGINT') as Function[]).at(-1) as () => Promise<void>;
    await handler();

    expect(server.close).toHaveBeenCalled();
    expect(exitSpy).toHaveBeenCalledWith(0);
  });
});
