import type { Server } from 'http';
import redisConnection from './redis';
import { prisma } from '../database/prisma';
import logger from './logger';

export interface Closable {
  close(): Promise<void> | void;
}

export interface ShutdownOptions {
  httpServer: Server;
  closables?: Closable[];
  timeoutMs?: number;
}

let _shuttingDown = false;

/** Test teardown only — do not call in production. */
export function _resetShutdownState(): void {
  _shuttingDown = false;
}

/** True once a graceful shutdown has begun. Used by the process guards so a
 *  late error during shutdown does not force its own competing exit. */
export function isShuttingDown(): boolean {
  return _shuttingDown;
}

export function registerGracefulShutdown({
  httpServer,
  closables = [],
  timeoutMs = 9000,
}: ShutdownOptions): void {
  const shutdown = async () => {
    if (_shuttingDown) return;
    _shuttingDown = true;

    logger.info('Graceful shutdown initiated');

    const timer = setTimeout(() => {
      logger.error('Shutdown timed out — forcing exit');
      process.exit(1);
    }, timeoutMs);

    try {
      await new Promise<void>((resolve) => {
        httpServer.close((err) => {
          if (err) logger.warn({ err }, 'HTTP server was not running');
          resolve();
        });
      });
    } catch (err) {
      logger.error({ err }, 'Error closing HTTP server');
    }

    for (const closable of closables) {
      try {
        await closable.close();
      } catch (err) {
        logger.error({ err }, 'Error closing resource');
      }
    }

    try {
      await redisConnection.quit();
    } catch (err) {
      logger.error({ err }, 'Error disconnecting Redis');
    }

    try {
      await prisma.$disconnect();
    } catch (err) {
      logger.error({ err }, 'Error disconnecting Prisma');
    }

    clearTimeout(timer);
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
