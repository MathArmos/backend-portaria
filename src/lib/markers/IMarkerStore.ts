export interface IMarkerStore {
  /** Atomically set the key if absent (or expired). Returns true if set (new entry), false if already present and not expired. Fail-open: returns true on DB error. */
  setIfAbsent(tenantId: string, key: string, ttlSeconds: number): Promise<boolean>;
  /** Atomically increment the counter and reset TTL. If the previous entry is expired, resets count to 1. Fail-open: returns 0 on DB error. */
  incrWithTtl(tenantId: string, key: string, ttlSeconds: number): Promise<number>;
  /** Returns true if the key exists and has not expired. Fail-open: returns false on DB error. */
  exists(tenantId: string, key: string): Promise<boolean>;
  /** Deletes the marker. No-op if absent. Errors are suppressed. */
  delete(tenantId: string, key: string): Promise<void>;
  /**
   * GCR-17 / T24 — global TTL sweep: deletes every row whose `expiresAt` is in the
   * past (rows with a null `expiresAt` never expire and are kept). Cross-tenant
   * maintenance, like `messageRepository.deleteExpired`. Returns the row count.
   * Fail-open: returns 0 on DB error.
   */
  purgeExpired(now?: Date): Promise<number>;
}
