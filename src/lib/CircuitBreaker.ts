import logger from './logger';
import { CircuitOpenError } from './errors/CircuitOpenError';

type State = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

interface CircuitBreakerOptions {
  failureThreshold?: number;
  windowSize?: number;
  cooldownMs?: number;
}

export class CircuitBreaker {

  private readonly name: string;
  private readonly failureThreshold: number;
  private readonly windowSize: number;
  private readonly cooldownMs: number;

  private state: State = 'CLOSED';
  private failureCount: number = 0;
  private callCount: number = 0;
  private openedAt: number | null = null;
  private isProbing: boolean = false;

  constructor(name: string, options?: CircuitBreakerOptions) {

    this.name = name;
    this.failureThreshold = options?.failureThreshold ?? parseInt(process.env.CB_FAILURE_THRESHOLD ?? '3', 10);
    this.windowSize = options?.windowSize ?? parseInt(process.env.CB_WINDOW_SIZE ?? '5', 10);
    this.cooldownMs = options?.cooldownMs ?? parseInt(process.env.CB_COOLDOWN_MS ?? '30000', 10);
  }

  async fire<T>(fn: () => Promise<T>): Promise<T> {

    if (this.state === 'OPEN') {

      const elapsed = Date.now() - (this.openedAt ?? 0);

      if (elapsed >= this.cooldownMs) {

        this.state = 'HALF_OPEN';
        logger.warn({ circuit: this.name }, `[CircuitBreaker] ${this.name} → HALF_OPEN`);
      } else {

        throw new CircuitOpenError(this.name);
      }
    }

    if (this.state === 'HALF_OPEN') {

      if (this.isProbing) {

        throw new CircuitOpenError(this.name);
      }

      this.isProbing = true;
    }

    try {

      const result = await fn();

      if (this.state === 'HALF_OPEN') {

        this.state = 'CLOSED';
        this.failureCount = 0;
        this.callCount = 0;
        this.isProbing = false;
        logger.warn({ circuit: this.name }, `[CircuitBreaker] ${this.name} → CLOSED`);
      } else {

        this.callCount += 1;

        if (this.callCount >= this.windowSize) {

          this.failureCount = 0;
          this.callCount = 0;
        }
      }

      return result;
    } catch (err) {

      if (this.state === 'HALF_OPEN') {

        this.state = 'OPEN';
        this.openedAt = Date.now();
        this.isProbing = false;
        logger.warn({ circuit: this.name }, `[CircuitBreaker] ${this.name} → OPEN (probe failed)`);
      } else {

        this.failureCount += 1;
        this.callCount += 1;

        if (this.failureCount >= this.failureThreshold) {

          this.state = 'OPEN';
          this.openedAt = Date.now();
          logger.warn({ circuit: this.name }, `[CircuitBreaker] ${this.name} → OPEN`);
        }
      }

      throw err;
    }
  }
}
