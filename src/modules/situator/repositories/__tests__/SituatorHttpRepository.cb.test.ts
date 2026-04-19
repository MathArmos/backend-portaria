/**
 * PROD-CB-06 — SituatorHttpRepository circuit-breaker propagation
 *
 * Verifies that SituatorHttpRepository exposes CircuitOpenError to callers
 * after failureThreshold consecutive fetch failures, and that fetch is NOT
 * called again once the breaker is OPEN.
 *
 * Uses the REAL CircuitBreaker — no mocking of that class.
 */

// ─── Env vars must be set before any module that reads config is imported ─────
process.env.JWT_SECRET = 'test-jwt-secret-that-is-at-least-32-chars-long!!';
process.env.ADMIN_SECRET = 'test-admin-secret';
process.env.SITUATOR_WEBHOOK_TOKEN = 'test-webhook-token';
process.env.SITUATOR_TOKEN = 'test-situator-token';
process.env.SITUATOR_BASE_URL = 'https://situator.test';

// ─── Force a known failureThreshold so the test is deterministic ──────────────
const FAILURE_THRESHOLD = 3;
process.env.CB_FAILURE_THRESHOLD = String(FAILURE_THRESHOLD);

// ─── Silence logger ───────────────────────────────────────────────────────────
jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

import SituatorHttpRepository from '../SituatorHttpRepository';
import SituatorAuthService from '../../services/SituatorAuthService';
import { CircuitOpenError } from '../../../../lib/errors/CircuitOpenError';
import { RegisterAccessDTO } from '../../models/SituatorDTOs';

// ─── Minimal RegisterAccessDTO fixture ────────────────────────────────────────
const accessDTO: RegisterAccessDTO = {
  condominiumAccountId: 'condo-001',
  eventCode: 'EVT-01',
  message: 'Test access',
  priority: 1,
};

// ─── Helper: build a repository with a mocked authService ────────────────────
function buildRepo(): {
  repo: SituatorHttpRepository;
  authService: jest.Mocked<Pick<SituatorAuthService, 'getCookieHeader' | 'invalidate'>>;
} {
  const authService = {
    getCookieHeader: jest.fn().mockResolvedValue('Seventh.Auth=fake-cookie'),
    invalidate: jest.fn(),
  } as jest.Mocked<Pick<SituatorAuthService, 'getCookieHeader' | 'invalidate'>>;

  const repo = new SituatorHttpRepository(authService as unknown as SituatorAuthService);

  return { repo, authService };
}

describe('SituatorHttpRepository — Circuit Breaker (PROD-CB-06)', () => {

  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    // Reset any previous spy
    fetchSpy = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  // ─────────────────────────────────────────────────────────────────────────
  it('[PROD-CB-06] trips the breaker after failureThreshold fetch rejections', async () => {

    const { repo } = buildRepo();

    // Make every fetch call reject with a network error
    fetchSpy.mockRejectedValue(new Error('network error'));

    // Fire failureThreshold calls — each must propagate the network error
    for (let i = 0; i < FAILURE_THRESHOLD; i++) {
      await expect(repo.registerAccess('tenant-1', accessDTO)).rejects.toThrow('network error');
    }

    // fetch must have been called exactly failureThreshold times
    expect(fetchSpy).toHaveBeenCalledTimes(FAILURE_THRESHOLD);
  });

  // ─────────────────────────────────────────────────────────────────────────
  it('[PROD-CB-06] throws CircuitOpenError on the (failureThreshold+1)th call and does NOT call fetch again', async () => {

    const { repo } = buildRepo();

    // Trip the breaker
    fetchSpy.mockRejectedValue(new Error('network error'));
    for (let i = 0; i < FAILURE_THRESHOLD; i++) {
      await expect(repo.registerAccess('tenant-1', accessDTO)).rejects.toThrow('network error');
    }

    const fetchCallsAfterTrip = fetchSpy.mock.calls.length; // should be FAILURE_THRESHOLD

    // The very next call must be rejected with CircuitOpenError — fetch must NOT be invoked
    await expect(repo.registerAccess('tenant-1', accessDTO)).rejects.toThrow(CircuitOpenError);

    // fetch call count must not have increased
    expect(fetchSpy).toHaveBeenCalledTimes(fetchCallsAfterTrip);
  });

  // ─────────────────────────────────────────────────────────────────────────
  it('[PROD-CB-06] CircuitOpenError message contains the service name "Situator"', async () => {

    const { repo } = buildRepo();

    fetchSpy.mockRejectedValue(new Error('network error'));
    for (let i = 0; i < FAILURE_THRESHOLD; i++) {
      await expect(repo.registerAccess('tenant-1', accessDTO)).rejects.toThrow('network error');
    }

    await expect(repo.registerAccess('tenant-1', accessDTO)).rejects.toThrow(/Situator/);
  });

  // ─────────────────────────────────────────────────────────────────────────
  it('[PROD-CB-06] multiple callers all receive CircuitOpenError once breaker is OPEN', async () => {

    const { repo } = buildRepo();

    fetchSpy.mockRejectedValue(new Error('network error'));
    for (let i = 0; i < FAILURE_THRESHOLD; i++) {
      await expect(repo.registerAccess('tenant-1', accessDTO)).rejects.toThrow('network error');
    }

    // All subsequent concurrent calls should see CircuitOpenError
    const results = await Promise.allSettled([
      repo.registerAccess('tenant-1', accessDTO),
      repo.registerAccess('tenant-1', accessDTO),
      repo.registerAccess('tenant-1', accessDTO),
    ]);

    for (const result of results) {
      expect(result.status).toBe('rejected');
      expect((result as PromiseRejectedResult).reason).toBeInstanceOf(CircuitOpenError);
    }

    // fetch must still only have been called FAILURE_THRESHOLD times total
    expect(fetchSpy).toHaveBeenCalledTimes(FAILURE_THRESHOLD);
  });

  // ─────────────────────────────────────────────────────────────────────────
  it('[PROD-CB-06] breaker does NOT open before failureThreshold is reached', async () => {

    const { repo } = buildRepo();

    // Fail only (failureThreshold - 1) times
    fetchSpy.mockRejectedValue(new Error('network error'));
    for (let i = 0; i < FAILURE_THRESHOLD - 1; i++) {
      await expect(repo.registerAccess('tenant-1', accessDTO)).rejects.toThrow('network error');
    }

    // Now make the next call succeed — it should reach fetch, not be short-circuited
    const mockResponse = {
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({ id: 42 }),
    } as unknown as Response;

    fetchSpy.mockResolvedValueOnce(mockResponse);

    const result = await repo.registerAccess('tenant-1', accessDTO);
    expect(result.situatorRef).toBe('42');

    // fetch was called FAILURE_THRESHOLD times total (threshold-1 failures + 1 success)
    expect(fetchSpy).toHaveBeenCalledTimes(FAILURE_THRESHOLD);
  });
});
