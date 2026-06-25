export interface IRateLimitStore {
  /**
   * Atomic sliding-window admission check. Counts non-expired hits for
   * (tenantId, key); if below `maxHits` it records a new hit (TTL = windowSeconds)
   * and returns true (allowed), otherwise returns false (blocked).
   * Fail-open: returns true on DB error.
   */
  isAllowed(
    tenantId: string,
    key: string,
    maxHits: number,
    windowSeconds: number,
  ): Promise<boolean>;

  /**
   * Unconditionally records a hit (TTL = windowSeconds) and returns the current
   * count of non-expired hits for (tenantId, key). Used by the express-rate-limit
   * Store adapter, which compares the returned count against its own `max`.
   * Fail-open: returns 0 on DB error (caller sees "under limit").
   */
  increment(tenantId: string, key: string, windowSeconds: number): Promise<number>;

  /**
   * GCR-17 / T24 — global TTL sweep: deletes every hit whose `expiresAt` is in the
   * past. Cross-tenant maintenance, like `messageRepository.deleteExpired`.
   * Returns the row count. Fail-open: returns 0 on DB error.
   */
  purgeExpired(now?: Date): Promise<number>;
}
