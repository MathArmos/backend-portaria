import redisConnection from '../redis';
import logger from '../logger';

export const RETENTION_HEARTBEAT_KEY = 'msg-retention:last-success';
export const RETENTION_STALE_THRESHOLD_MS = 25 * 60 * 60 * 1000; // 25h (cron is daily)
const HEARTBEAT_TTL_SECONDS = 7 * 24 * 60 * 60;                  // 7d, readable by external monitors

export async function recordPurgeSuccess(deletedCount: number, now = Date.now()): Promise<void> {
  await redisConnection.set(
    RETENTION_HEARTBEAT_KEY,
    JSON.stringify({ ts: now, deletedCount }),
    'EX', HEARTBEAT_TTL_SECONDS,
  );
}

export async function checkRetentionHeartbeatOnBoot(now = Date.now()): Promise<void> {
  try {
    const raw = await redisConnection.get(RETENTION_HEARTBEAT_KEY);

    if (!raw) {
      logger.warn(
        { alert: 'LGPD_RETENTION_NO_HEARTBEAT' },
        '[MessageRetention] No purge heartbeat (first boot, Redis flush, or expired)',
      );
      return;
    }

    const { ts } = JSON.parse(raw) as { ts: number; deletedCount: number };
    const ageMs = now - ts;

    if (ageMs > RETENTION_STALE_THRESHOLD_MS) {
      logger.error(
        {
          alert: 'LGPD_RETENTION_STALE',
          lastSuccessTs: new Date(ts).toISOString(),
          ageHours: Math.round(ageMs / 3.6e6),
        },
        '[MessageRetention] Purge heartbeat stale — worker may have stopped; PII may be retained past LGPD window',
      );
    } else {
      logger.info(
        { lastSuccessTs: new Date(ts).toISOString() },
        '[MessageRetention] Purge heartbeat healthy',
      );
    }
  } catch (err) {
    // Detection must never crash the worker boot.
    logger.error(
      { err, alert: 'LGPD_RETENTION_HEARTBEAT_CHECK_FAILED' },
      '[MessageRetention] Heartbeat boot check failed',
    );
  }
}
