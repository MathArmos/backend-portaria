/**
 * SituatorFactory — production-guard test (TM-005 hardening, Stream H2).
 *
 * Verifies that `makeSituatorRepository` refuses to return the mock implementation
 * when NODE_ENV=production, even if SITUATOR_USE_MOCK=true is set. Without this
 * guard, a leaked flag in production would silently disable all physical access
 * event registration.
 */

import { makeSituatorRepository } from '../factories/SituatorFactory';
import SituatorMockRepository from '../repositories/SituatorMockRepository';

describe('SituatorFactory — SITUATOR_USE_MOCK production guard (TM-005)', () => {

  const originalNodeEnv = process.env.NODE_ENV;
  const originalUseMock = process.env.SITUATOR_USE_MOCK;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;

    if (originalUseMock === undefined) {
      delete process.env.SITUATOR_USE_MOCK;
    } else {
      process.env.SITUATOR_USE_MOCK = originalUseMock;
    }
  });

  it('[MOCK-GUARD-01] NODE_ENV=production + SITUATOR_USE_MOCK=true → throws', () => {

    process.env.NODE_ENV = 'production';
    process.env.SITUATOR_USE_MOCK = 'true';

    expect(() => makeSituatorRepository()).toThrow(
      'SITUATOR_USE_MOCK=true is not allowed when NODE_ENV=production',
    );
  });

  it('[MOCK-GUARD-02] NODE_ENV=development + SITUATOR_USE_MOCK=true → returns mock (dev convenience preserved)', () => {

    process.env.NODE_ENV = 'development';
    process.env.SITUATOR_USE_MOCK = 'true';

    expect(makeSituatorRepository()).toBeInstanceOf(SituatorMockRepository);
  });

  it('[MOCK-GUARD-03] NODE_ENV=test → always returns mock regardless of flag (test isolation preserved)', () => {

    process.env.NODE_ENV = 'test';
    delete process.env.SITUATOR_USE_MOCK;

    expect(makeSituatorRepository()).toBeInstanceOf(SituatorMockRepository);
  });
});
