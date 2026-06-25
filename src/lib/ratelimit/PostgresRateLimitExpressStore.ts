import type { Store, ClientRateLimitInfo, Options } from 'express-rate-limit';
import { IRateLimitStore } from './IRateLimitStore';

/**
 * Adapts {@link IRateLimitStore} to the express-rate-limit `Store` interface so
 * the login limiter is backed by Postgres instead of Redis. express-rate-limit
 * owns the `max` comparison; this store only records a hit and reports the
 * running count for the key.
 *
 * The sliding-window store has no precise per-request decrement, so `decrement`
 * and `resetKey` are best-effort no-ops — rows age out by TTL. The login limiter
 * uses neither `skipFailedRequests` nor `skipSuccessfulRequests`, so `decrement`
 * is never invoked in practice.
 */
export class PostgresRateLimitExpressStore implements Store {
  private windowMs = 15 * 60 * 1000;
  localKeys = true;

  constructor(
    private store: IRateLimitStore,
    private resolveTenantId: () => string,
    private prefix = 'loginrl:',
  ) {}

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const windowSeconds = Math.ceil(this.windowMs / 1000);
    const tenantId = this.resolveTenantId() || 'tenant-root';
    const totalHits = await this.store.increment(tenantId, `${this.prefix}${key}`, windowSeconds);

    return {
      totalHits,
      resetTime: new Date(Date.now() + this.windowMs),
    };
  }

  async decrement(_key: string): Promise<void> {
    // No-op: sliding-window store cannot precisely undo a single hit; rows expire by TTL.
  }

  async resetKey(_key: string): Promise<void> {
    // No-op: keys are not individually reset; entries age out via expiresAt.
  }
}
