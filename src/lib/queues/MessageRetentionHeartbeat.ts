import { prisma } from '../../database/prisma';
import { PrismaConversationStateStore } from '../conversation-state/PrismaConversationStateStore';
import { IConversationStateStore } from '../conversation-state/IConversationStateStore';
import logger from '../logger';

export const RETENTION_HEARTBEAT_KEY = 'msg-retention:last-success';
export const RETENTION_STALE_THRESHOLD_MS = 25 * 60 * 60 * 1000; // 25h (cron is daily)
const HEARTBEAT_TTL_SECONDS = 7 * 24 * 60 * 60; // 7d, readable by external monitors

// The heartbeat is global (not per-conversation); persist it under the deployment
// tenant. Single-tenant today via TENANT_ID env (see ConversationService TODO).
function heartbeatTenantId(): string {
  return process.env.TENANT_ID ?? 'tenant-root';
}

// Default store backed by the Prisma singleton; overridable in tests.
const defaultStore: IConversationStateStore = new PrismaConversationStateStore(prisma);

export async function recordPurgeSuccess(
  deletedCount: number,
  now = Date.now(),
  store: IConversationStateStore = defaultStore,
): Promise<void> {
  await store.set(
    heartbeatTenantId(),
    RETENTION_HEARTBEAT_KEY,
    JSON.stringify({ ts: now, deletedCount }),
    HEARTBEAT_TTL_SECONDS,
  );
}

export async function checkRetentionHeartbeatOnBoot(
  now = Date.now(),
  store: IConversationStateStore = defaultStore,
): Promise<void> {
  try {
    const raw = await store.get(heartbeatTenantId(), RETENTION_HEARTBEAT_KEY);

    if (!raw) {
      logger.warn(
        { alert: 'LGPD_RETENTION_NO_HEARTBEAT' },
        '[MessageRetention] No purge heartbeat (first boot, state purged, or expired)',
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
