/**
 * PROD-CB-06 — MetaSenderService circuit breaker
 *
 * Verifies that MetaSenderService trips the CircuitBreaker after
 * `failureThreshold` consecutive failures, and that the breaker
 * swallows CircuitOpenError internally (sendText resolves) while
 * NOT forwarding the call to fetch.
 *
 * --- TASK 08b CANCELLED ---
 * Task 08b proposed making sendText/sendTemplate propagate CircuitOpenError
 * to comply strictly with PROD-CB-06 ("não engolir em silêncio"). It was
 * cancelled because this contract is intentionally different for the Meta
 * sender: swallowing is the correct behavior here.
 *
 * Rationale (from .specs/features/spec-circuit-breakers/CONTEXT.md):
 *   "MetaSenderService retorna void sem tentar enviar. O job BullMQ finaliza
 *    com sucesso. Evita reprocessamento do LLM e duplicação de registros no
 *    Situator."
 *
 * If CircuitOpenError propagated, every unguarded `await sendText()` call in
 * ConversationService (~8 sites), MetaWebhookService, MessageDispatcherService,
 * and ReviewDispatchService would bubble up to the BullMQ worker, causing
 * job failure → retry → LLM re-run → Situator duplication — the exact
 * cascade the circuit breaker is meant to prevent.
 *
 * PROD-CB-06 applies to OpenAI and Situator consumers (whose callers have
 * proper try/catch). For MetaSenderService the canonical contract is: trip
 * the breaker, drop the message, log warn, return void.
 */

jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import MetaSenderService from '../MetaSenderService';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a minimal Response-like object that globalThis.fetch can return. */
function makeResponse(ok: boolean, status = 500): Response {

  return {
    ok,
    status,
    json: async () => ({}),
    text: async () => '',
  } as unknown as Response;
}

// ---------------------------------------------------------------------------
// Constants — must align with CircuitBreaker defaults
// ---------------------------------------------------------------------------

/**
 * Default failureThreshold in CircuitBreaker is driven by CB_FAILURE_THRESHOLD
 * env var (defaults to 3). We set it explicitly here so the test is not
 * sensitive to whatever the process env might have at runtime.
 */
const FAILURE_THRESHOLD = 3;

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('MetaSenderService — circuit breaker [PROD-CB-06]', () => {

  let service: MetaSenderService;
  let fetchSpy: jest.SpyInstance;

  beforeAll(() => {

    // Env vars required by sendText guard.
    process.env.META_PHONE_NUMBER_ID = 'test-phone-id';
    process.env.META_ACCESS_TOKEN = 'test-access-token';

    // Force the CircuitBreaker to use our known threshold.
    process.env.CB_FAILURE_THRESHOLD = String(FAILURE_THRESHOLD);
    // Ensure cooldown is long enough that the breaker stays OPEN during the test.
    process.env.CB_COOLDOWN_MS = '60000';

    // Use fake timers so that the sleep() calls inside fetchWithRetry resolve
    // instantly without actually waiting — preventing test timeouts.
    jest.useFakeTimers();
  });

  afterAll(() => {

    jest.clearAllTimers();
    jest.useRealTimers();
  });

  beforeEach(() => {

    // Each test gets a fresh service instance so the breaker starts CLOSED.
    service = new MetaSenderService();

    // Return a non-ok response on every fetch attempt so each sendText call
    // registers a failure on the circuit breaker.
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(makeResponse(false, 500));
  });

  afterEach(() => {

    fetchSpy.mockRestore();
  });

  // -------------------------------------------------------------------------
  // Helper: run sendText and advance fake timers so internal sleeps complete.
  // fetchWithRetry sleeps between retries; with fake timers we must run all
  // pending promises + timers to let the call resolve.
  // -------------------------------------------------------------------------

  async function callSendText(phone: string, text: string): Promise<void> {

    const promise = service.sendText(phone, text);

    // Advance all pending fake timers (the sleep() calls inside fetchWithRetry)
    // and flush the microtask queue repeatedly until the promise settles.
    await jest.runAllTimersAsync();

    return promise;
  }

  // -------------------------------------------------------------------------

  it('[PROD-CB-06] breaker trips after failureThreshold failures and next call does not reach fetch', async () => {

    // Trip the breaker.
    for (let i = 0; i < FAILURE_THRESHOLD; i++) {

      await callSendText('5511999', 'hello');
    }

    const fetchCallsAfterTripping = fetchSpy.mock.calls.length;

    // Breaker is now OPEN. The next sendText must resolve (CircuitOpenError is
    // caught internally) and must NOT invoke fetch again.
    await callSendText('5511999', 'hello');

    expect(fetchSpy).toHaveBeenCalledTimes(fetchCallsAfterTripping);
  });

  // -------------------------------------------------------------------------

  it('[PROD-CB-06] fetch call count grows only during CLOSED state, not after breaker opens', async () => {

    // Trip breaker.
    for (let i = 0; i < FAILURE_THRESHOLD; i++) {

      await callSendText('5511999', 'world');
    }

    const countWhenOpen = fetchSpy.mock.calls.length;

    // Multiple calls while OPEN — none should touch fetch.
    await callSendText('5511999', 'dropped1');
    await callSendText('5511999', 'dropped2');

    expect(fetchSpy).toHaveBeenCalledTimes(countWhenOpen);
  });

  // -------------------------------------------------------------------------

  it('[PROD-CB-06] CircuitOpenError is swallowed — sendText resolves void after breaker opens', async () => {

    // Trip breaker.
    for (let i = 0; i < FAILURE_THRESHOLD; i++) {

      await callSendText('5511999', 'trip');
    }

    // After the breaker is OPEN, sendText catches CircuitOpenError internally
    // and must return undefined without re-throwing.
    const result = await callSendText('5511999', 'after-open');

    expect(result).toBeUndefined();
  });

  // -------------------------------------------------------------------------

  it('[PROD-CB-06] fetch IS called during CLOSED phase (sanity: breaker does not short-circuit early)', async () => {

    // Fewer calls than threshold — breaker stays CLOSED, fetch must be called.
    const callsBelowThreshold = FAILURE_THRESHOLD - 1;

    for (let i = 0; i < callsBelowThreshold; i++) {

      await callSendText('5511999', 'pre-trip');
    }

    // fetchWithRetry retries up to 3 times per sendText; we only verify fetch
    // was called at least once.
    expect(fetchSpy.mock.calls.length).toBeGreaterThan(0);
  });
});
