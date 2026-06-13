/**
 * PROD-CB-06 — GeminiService circuit-breaker propagation
 *
 * Proves that GeminiService delegates to CircuitBreaker (real implementation)
 * and surfaces CircuitOpenError to callers instead of swallowing it.
 */

import { CircuitOpenError } from '../../../../lib/errors/CircuitOpenError';

// ---------------------------------------------------------------------------
// Mocks — must be declared before any import that triggers module evaluation
// ---------------------------------------------------------------------------

const mockGenerateContent = jest.fn();

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent: mockGenerateContent },
  })),
}));

jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

// ---------------------------------------------------------------------------
// SUT — imported AFTER mocks are hoisted
// ---------------------------------------------------------------------------

import GeminiService from '../services/GeminiService';
import { LLMMessage } from '../../models/AgentDTOs';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Minimal valid arguments for GeminiService.chat */
const SYSTEM_PROMPT = 'You are a test assistant.';
const MESSAGES: LLMMessage[] = [{ role: 'user', content: 'hello' }];

/** A valid (non-empty) Gemini response that keeps the breaker CLOSED */
function makeSuccessResponse() {
  return {
    text: 'ok',
    functionCalls: [] as { name: string; args?: Record<string, unknown> }[],
    usageMetadata: {
      promptTokenCount: 1,
      candidatesTokenCount: 1,
      thoughtsTokenCount: 0,
      totalTokenCount: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('GeminiService — CircuitBreaker integration [PROD-CB-06]', () => {

  // Read the same default the CircuitBreaker constructor reads so the test is
  // not hard-coded to a magic number.
  const FAILURE_THRESHOLD = parseInt(process.env.CB_FAILURE_THRESHOLD ?? '3', 10);

  beforeEach(() => {
    mockGenerateContent.mockReset();
    // Restore env in case a previous test mutated it
    delete process.env.CB_COOLDOWN_MS;
  });

  it(`[PROD-CB-06] trips the circuit after ${FAILURE_THRESHOLD} consecutive failures and throws CircuitOpenError on the next call`, async () => {

    // Use a long cooldown so the breaker stays OPEN during the test.
    process.env.CB_COOLDOWN_MS = '60000';

    // Each failed call must throw so the breaker increments failureCount.
    mockGenerateContent.mockRejectedValue(new Error('provider error'));

    const svc = new GeminiService();

    // --- Phase 1: exhaust the failure budget ---
    for (let i = 0; i < FAILURE_THRESHOLD; i++) {
      await expect(svc.chat(SYSTEM_PROMPT, MESSAGES)).rejects.toThrow('provider error');
    }

    // The mock must have been called exactly failureThreshold times so far.
    expect(mockGenerateContent).toHaveBeenCalledTimes(FAILURE_THRESHOLD);

    // --- Phase 2: the next call must be rejected by the breaker itself ---
    await expect(svc.chat(SYSTEM_PROMPT, MESSAGES)).rejects.toThrow(CircuitOpenError);

    // The mock must NOT have been called again — the breaker short-circuited.
    expect(mockGenerateContent).toHaveBeenCalledTimes(FAILURE_THRESHOLD);
  });

  it(`[PROD-CB-06] does not open the circuit when failures are below the threshold`, async () => {

    mockGenerateContent
      .mockRejectedValueOnce(new Error('transient'))
      .mockResolvedValue(makeSuccessResponse());

    const svc = new GeminiService();

    // First call fails — below threshold.
    await expect(svc.chat(SYSTEM_PROMPT, MESSAGES)).rejects.toThrow('transient');

    // Second call succeeds — circuit remains CLOSED.
    const result = await svc.chat(SYSTEM_PROMPT, MESSAGES);
    expect(result.stopReason).toBe('end_turn');
  });

  it(`[PROD-CB-06] propagates CircuitOpenError — never wraps or swallows it`, async () => {

    process.env.CB_COOLDOWN_MS = '60000';

    mockGenerateContent.mockRejectedValue(new Error('provider error'));

    const svc = new GeminiService();

    for (let i = 0; i < FAILURE_THRESHOLD; i++) {
      await expect(svc.chat(SYSTEM_PROMPT, MESSAGES)).rejects.toThrow(Error);
    }

    // The rejection must be an instance of CircuitOpenError specifically.
    let caughtError: unknown;
    try {
      await svc.chat(SYSTEM_PROMPT, MESSAGES);
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(CircuitOpenError);
    expect((caughtError as CircuitOpenError).message).toMatch(/circuit is OPEN/i);
  });
});
