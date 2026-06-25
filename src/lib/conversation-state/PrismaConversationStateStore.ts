import { PrismaClient } from '@prisma/client';
import logger from '../logger';
import { IConversationStateStore } from './IConversationStateStore';

/**
 * Postgres-backed key/value store over the `ConversationState` table, replacing
 * the ad-hoc Redis keys used for the 24h window, review attempts, collection
 * flows and the retention heartbeat.
 *
 * The flat call-site key (e.g. `collection:control:<sessionId>`) is split on the
 * first `:` into the model's `scope` + `key` so the `@@unique([tenantId, scope,
 * key])` index is used and rows are grouped by concern. Keys without a `:` fall
 * back to scope `default`.
 *
 * All methods fail-open (get/exists → null/false, set/delete → suppressed) so a
 * DB outage degrades gracefully rather than wedging the conversation pipeline.
 */
export class PrismaConversationStateStore implements IConversationStateStore {
  constructor(private prisma: PrismaClient) {}

  private split(flatKey: string): { scope: string; key: string } {
    const idx = flatKey.indexOf(':');
    if (idx === -1) return { scope: 'default', key: flatKey };
    return { scope: flatKey.slice(0, idx), key: flatKey.slice(idx + 1) };
  }

  async get(tenantId: string, flatKey: string): Promise<string | null> {
    const { scope, key } = this.split(flatKey);
    const now = new Date();

    try {
      const row = await this.prisma.conversationState.findUnique({
        where: { tenantId_scope_key: { tenantId, scope, key } },
        select: { value: true, expiresAt: true },
      });

      if (!row) return null;
      if (row.expiresAt !== null && row.expiresAt < now) return null;
      return row.value;
    } catch (err) {
      logger.warn({ err, tenantId, flatKey }, '[ConversationStateStore] get DB error — fail open');
      return null;
    }
  }

  async set(tenantId: string, flatKey: string, value: string, ttlSeconds?: number): Promise<void> {
    const { scope, key } = this.split(flatKey);
    const now = new Date();
    const expiresAt = ttlSeconds !== undefined ? new Date(now.getTime() + ttlSeconds * 1000) : null;

    try {
      await this.prisma.conversationState.upsert({
        where: { tenantId_scope_key: { tenantId, scope, key } },
        create: { tenantId, scope, key, value, expiresAt },
        update: { value, expiresAt },
      });
    } catch (err) {
      logger.warn({ err, tenantId, flatKey }, '[ConversationStateStore] set DB error — suppressed');
    }
  }

  async delete(tenantId: string, flatKey: string): Promise<void> {
    const { scope, key } = this.split(flatKey);

    try {
      await this.prisma.conversationState.deleteMany({ where: { tenantId, scope, key } });
    } catch (err) {
      logger.warn(
        { err, tenantId, flatKey },
        '[ConversationStateStore] delete DB error — suppressed',
      );
    }
  }

  async exists(tenantId: string, flatKey: string): Promise<boolean> {
    return (await this.get(tenantId, flatKey)) !== null;
  }

  async purgeExpired(now: Date = new Date()): Promise<number> {
    try {
      // `expiresAt < now` excludes null (non-expiring) rows; index @@index([expiresAt]).
      const result = await this.prisma.conversationState.deleteMany({
        where: { expiresAt: { lt: now } },
      });
      return result.count;
    } catch (err) {
      logger.warn({ err }, '[ConversationStateStore] purgeExpired DB error — fail open (0)');
      return 0;
    }
  }
}
