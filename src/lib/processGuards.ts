import logger from './logger';
import { isShuttingDown } from './shutdown';

/**
 * GR-7.1 — last-resort handler for an unhandled rejection / uncaught exception.
 * Logs structured context, then exits non-zero so the orchestrator (Cloud Run)
 * restarts a process left in an unknown state. If a graceful shutdown is already
 * in progress the error is logged but NOT force-exited, so shutdown finishes.
 */
export function handleFatal(
  event: 'unhandled_rejection' | 'uncaught_exception',
  err: unknown,
  exit: (code: number) => void = process.exit,
): void {
  if (isShuttingDown()) {
    logger.warn(
      { event, err },
      '[processGuards] error during shutdown — letting graceful shutdown proceed',
    );
    return;
  }

  logger.error({ event, err }, '[processGuards] fatal process error — exiting');

  exit(1);
}

export function registerProcessGuards(): void {
  process.on('unhandledRejection', (reason) => handleFatal('unhandled_rejection', reason));
  process.on('uncaughtException', (err) => handleFatal('uncaught_exception', err));
}
