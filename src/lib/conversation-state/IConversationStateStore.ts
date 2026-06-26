export interface IConversationStateStore {
  /** Returns the stored value, or null if absent or expired. Fail-open: null on DB error. */
  get(tenantId: string, key: string): Promise<string | null>;
  /**
   * Upserts the value. `ttlSeconds` sets `expiresAt = now + ttl`; omit it for a
   * non-expiring entry. Errors are suppressed (fail-open).
   */
  set(tenantId: string, key: string, value: string, ttlSeconds?: number): Promise<void>;
  /** Deletes the entry. No-op if absent. Errors are suppressed. */
  delete(tenantId: string, key: string): Promise<void>;
  /** Returns true if the entry exists and has not expired. Fail-open: false on DB error. */
  exists(tenantId: string, key: string): Promise<boolean>;
  /**
   * GCR-17 / T24 — global TTL sweep: deletes every row whose `expiresAt` is in the
   * past (rows with a null `expiresAt` never expire and are kept). Cross-tenant
   * maintenance, like `messageRepository.deleteExpired`. Returns the row count.
   * Fail-open: returns 0 on DB error.
   */
  purgeExpired(now?: Date): Promise<number>;
}
