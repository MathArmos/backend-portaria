import { CircuitBreaker } from '../CircuitBreaker';
import { CircuitOpenError } from '../errors/CircuitOpenError';

jest.mock('../logger', () => ({
  __esModule: true,
  default: {
    warn: jest.fn(),
    info: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

const OPTIONS = {
  failureThreshold: 3,
  windowSize: 10,
  cooldownMs: 5000,
};

function makeBreaker() {
  return new CircuitBreaker('test-service', OPTIONS);
}

async function driveToOpen(breaker: CircuitBreaker, times = OPTIONS.failureThreshold) {
  for (let i = 0; i < times; i++) {
    await breaker.fire(() => Promise.reject(new Error('fail'))).catch(() => {});
  }
}

describe('CircuitBreaker', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: 0 });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ─── State machine ──────────────────────────────────────────────────────────

  describe('state machine', () => {
    it('[PROD-CB-01] reaches failureThreshold → OPEN → next call throws CircuitOpenError without invoking fn', async () => {
      const breaker = makeBreaker();
      const spy = jest.fn(() => Promise.reject(new Error('boom')));

      // Drive to OPEN
      for (let i = 0; i < OPTIONS.failureThreshold; i++) {
        await breaker.fire(spy).catch(() => {});
      }

      // fn was called exactly failureThreshold times so far
      expect(spy).toHaveBeenCalledTimes(OPTIONS.failureThreshold);

      // Next call must throw CircuitOpenError and must NOT invoke fn again
      const guardSpy = jest.fn(() => Promise.resolve('should-not-run'));
      await expect(breaker.fire(guardSpy)).rejects.toBeInstanceOf(CircuitOpenError);
      expect(guardSpy).not.toHaveBeenCalled();
    });

    it('[PROD-CB-03] successful HALF_OPEN probe → back to CLOSED, next call executes fn normally', async () => {
      const breaker = makeBreaker();
      await driveToOpen(breaker);

      // Advance past cooldown to allow HALF_OPEN transition
      jest.advanceTimersByTime(OPTIONS.cooldownMs);

      // Successful probe
      const probeSpy = jest.fn(() => Promise.resolve('ok'));
      await expect(breaker.fire(probeSpy)).resolves.toBe('ok');
      expect(probeSpy).toHaveBeenCalledTimes(1);

      // Should now be CLOSED — next call executes normally
      const nextSpy = jest.fn(() => Promise.resolve('next'));
      await expect(breaker.fire(nextSpy)).resolves.toBe('next');
      expect(nextSpy).toHaveBeenCalledTimes(1);
    });

    it('[PROD-CB-04] failed HALF_OPEN probe → back to OPEN, openedAt reset (cooldown restarts)', async () => {
      const breaker = makeBreaker();
      await driveToOpen(breaker);

      // Advance past first cooldown
      jest.advanceTimersByTime(OPTIONS.cooldownMs);

      // Failed probe
      await breaker.fire(() => Promise.reject(new Error('probe-fail'))).catch(() => {});

      // Circuit is OPEN again; a call immediately after must throw CircuitOpenError
      const immediateSpy = jest.fn(() => Promise.resolve('should-not-run'));
      await expect(breaker.fire(immediateSpy)).rejects.toBeInstanceOf(CircuitOpenError);
      expect(immediateSpy).not.toHaveBeenCalled();

      // After another full cooldown the breaker should allow a probe again
      jest.advanceTimersByTime(OPTIONS.cooldownMs);
      const secondProbeSpy = jest.fn(() => Promise.resolve('second-probe'));
      await expect(breaker.fire(secondProbeSpy)).resolves.toBe('second-probe');
      expect(secondProbeSpy).toHaveBeenCalledTimes(1);
    });
  });

  // ─── Window & cooldown ──────────────────────────────────────────────────────

  describe('window & cooldown', () => {
    it('[PROD-CB-02] OPEN + advance cooldownMs → next call transitions to HALF_OPEN and executes fn once', async () => {
      const breaker = makeBreaker();
      await driveToOpen(breaker);

      // Circuit should be OPEN; immediate call rejected
      await expect(breaker.fire(() => Promise.resolve('x'))).rejects.toBeInstanceOf(
        CircuitOpenError,
      );

      // Advance time past cooldown
      jest.advanceTimersByTime(OPTIONS.cooldownMs);

      // Now it should transition to HALF_OPEN and execute fn
      const fn = jest.fn(() => Promise.resolve('probing'));
      await expect(breaker.fire(fn)).resolves.toBe('probing');
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  // ─── Concurrent HALF_OPEN probe ─────────────────────────────────────────────

  describe('concurrent HALF_OPEN probe', () => {
    it('[PROD-CB-05] two concurrent calls in HALF_OPEN → second throws CircuitOpenError before probe resolves', async () => {
      const breaker = makeBreaker();
      await driveToOpen(breaker);

      jest.advanceTimersByTime(OPTIONS.cooldownMs);

      // Create a deferred promise so the first probe hangs in-flight
      let resolveProbe!: (v: string) => void;
      const probePromise = new Promise<string>((res) => {
        resolveProbe = res;
      });

      const firstCall = breaker.fire(() => probePromise);

      // Second call arrives while first probe is still in-flight
      const secondCall = breaker.fire(() => Promise.resolve('second'));

      // Second call must be rejected immediately with CircuitOpenError
      await expect(secondCall).rejects.toBeInstanceOf(CircuitOpenError);

      // Resolve first probe so we don't leave dangling promise
      resolveProbe('done');
      await expect(firstCall).resolves.toBe('done');
    });
  });

  // ─── Sync throw ─────────────────────────────────────────────────────────────

  describe('sync throw', () => {
    it('[PROD-EDGE-02] fn that throws synchronously is counted as a failure', async () => {
      const breaker = makeBreaker();

      const syncThrower = jest.fn(() => {
        throw new Error('sync error');
      }) as unknown as () => Promise<never>;

      // Drive to threshold - 1 failures with sync thrower
      for (let i = 0; i < OPTIONS.failureThreshold - 1; i++) {
        await breaker.fire(syncThrower).catch(() => {});
      }

      // Circuit still CLOSED at this point — last sync throw should open it
      await breaker.fire(syncThrower).catch(() => {});

      // Circuit must now be OPEN
      const guardSpy = jest.fn(() => Promise.resolve('should-not-run'));
      await expect(breaker.fire(guardSpy)).rejects.toBeInstanceOf(CircuitOpenError);
      expect(guardSpy).not.toHaveBeenCalled();
    });
  });
});
