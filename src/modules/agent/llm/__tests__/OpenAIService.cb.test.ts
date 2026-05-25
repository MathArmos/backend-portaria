/**
 * PROD-CB-06 — OpenAIService circuit-breaker propagation
 *
 * Proves that OpenAIService delegates to CircuitBreaker (real implementation)
 * and surfaces CircuitOpenError to callers instead of swallowing it.
 */

import { CircuitOpenError } from '../../../../lib/errors/CircuitOpenError';

// ---------------------------------------------------------------------------
// Mocks — must be declared before any import that triggers module evaluation
// ---------------------------------------------------------------------------

const mockCreate = jest.fn();

jest.mock('openai', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: mockCreate,
        },
      },
    })),
  };
});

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

import OpenAIService from '../services/OpenAIService';
import { LLMMessage } from '../../models/AgentDTOs';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Minimal valid arguments for OpenAIService.chat */
const SYSTEM_PROMPT = 'You are a test assistant.';
const MESSAGES: LLMMessage[] = [{ role: 'user', content: 'hello' }];

/** A valid (non-empty) OpenAI chat response that keeps the breaker CLOSED */
function makeSuccessResponse() {
  return {
    choices: [
      {
        finish_reason: 'stop',
        message: { content: 'ok', tool_calls: [] },
      },
    ],
    usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('OpenAIService — CircuitBreaker integration [PROD-CB-06]', () => {

  // Read the same default the CircuitBreaker constructor reads so the test is
  // not hard-coded to a magic number.
  const FAILURE_THRESHOLD = parseInt(process.env.CB_FAILURE_THRESHOLD ?? '3', 10);

  beforeEach(() => {
    mockCreate.mockReset();
    // Restore env in case a previous test mutated it
    delete process.env.CB_COOLDOWN_MS;
  });

  it(`[PROD-CB-06] trips the circuit after ${FAILURE_THRESHOLD} consecutive failures and throws CircuitOpenError on the next call`, async () => {

    // Use a long cooldown so the breaker stays OPEN during the test.
    process.env.CB_COOLDOWN_MS = '60000';

    // Each failed call must throw so the breaker increments failureCount.
    mockCreate.mockRejectedValue(new Error('provider error'));

    const svc = new OpenAIService();

    // --- Phase 1: exhaust the failure budget ---
    for (let i = 0; i < FAILURE_THRESHOLD; i++) {
      await expect(svc.chat(SYSTEM_PROMPT, MESSAGES)).rejects.toThrow('provider error');
    }

    // The mock must have been called exactly failureThreshold times so far.
    expect(mockCreate).toHaveBeenCalledTimes(FAILURE_THRESHOLD);

    // --- Phase 2: the next call must be rejected by the breaker itself ---
    await expect(svc.chat(SYSTEM_PROMPT, MESSAGES)).rejects.toThrow(CircuitOpenError);

    // The mock must NOT have been called again — the breaker short-circuited.
    expect(mockCreate).toHaveBeenCalledTimes(FAILURE_THRESHOLD);
  });

  it(`[PROD-CB-06] does not open the circuit when failures are below the threshold`, async () => {

    mockCreate
      .mockRejectedValueOnce(new Error('transient'))
      .mockResolvedValue(makeSuccessResponse());

    const svc = new OpenAIService();

    // First call fails — below threshold.
    await expect(svc.chat(SYSTEM_PROMPT, MESSAGES)).rejects.toThrow('transient');

    // Second call succeeds — circuit remains CLOSED.
    const result = await svc.chat(SYSTEM_PROMPT, MESSAGES);
    expect(result.stopReason).toBe('end_turn');
  });

  it(`[PROD-CB-06] propagates CircuitOpenError — never wraps or swallows it`, async () => {

    process.env.CB_COOLDOWN_MS = '60000';

    mockCreate.mockRejectedValue(new Error('provider error'));

    const svc = new OpenAIService();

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
