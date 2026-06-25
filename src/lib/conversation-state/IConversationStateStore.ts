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
}
