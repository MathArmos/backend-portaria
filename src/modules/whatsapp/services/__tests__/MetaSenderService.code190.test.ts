/**
 * RF-3.2 — MetaSenderService token-invalid observability
 *
 * A Meta send that fails with `code: 190` (expired/invalid META_ACCESS_TOKEN)
 * must emit a distinct, alertable CRITICAL line — `[MetaSender] META_ACCESS_TOKEN
 * invalid (code 190)` — separate from the generic "Meta API error body" log, so
 * a token expiry is greppable/alertable in Cloud Logging instead of hiding in the
 * generic failure storm.
 */

jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import MetaSenderService from '../MetaSenderService';
import logger from '../../../../lib/logger';

/** Build a minimal Response-like object that globalThis.fetch can return. */
function makeResponse(ok: boolean, status: number, body: string): Response {
  return {
    ok,
    status,
    json: async () => JSON.parse(body),
    text: async () => body,
  } as unknown as Response;
}

describe('MetaSenderService — code 190 token-invalid observability (RF-3.2)', () => {
  let service: MetaSenderService;
  let fetchSpy: jest.SpyInstance;

  beforeAll(() => {
    process.env.META_PHONE_NUMBER_ID = 'test-phone-id';
    process.env.META_ACCESS_TOKEN = 'test-access-token';
    // Keep the breaker well clear of tripping so the fetch/error-parse path runs.
    process.env.CB_FAILURE_THRESHOLD = '100';

    jest.useFakeTimers();
  });

  afterAll(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
    delete process.env.CB_FAILURE_THRESHOLD;
  });

  beforeEach(() => {
    service = new MetaSenderService();
    (logger.error as jest.Mock).mockClear();
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  async function callSendText(): Promise<void> {
    const promise = service.sendText('5511999', 'hello');
    await jest.runAllTimersAsync();
    return promise;
  }

  it('[RF3-190-01] a 190 error body triggers the dedicated critical log line', async () => {
    const body = JSON.stringify({
      error: { message: 'token expired', type: 'OAuthException', code: 190 },
    });
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(makeResponse(false, 401, body));

    await callSendText();

    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ code: 190 }),
      '[MetaSender] META_ACCESS_TOKEN invalid (code 190)',
    );
  });

  it('[RF3-190-02] a non-190 error body uses the generic error-body log, not the 190 line', async () => {
    const body = JSON.stringify({ error: { message: 'invalid recipient', code: 131000 } });
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(makeResponse(false, 400, body));

    await callSendText();

    expect(logger.error).not.toHaveBeenCalledWith(
      expect.anything(),
      '[MetaSender] META_ACCESS_TOKEN invalid (code 190)',
    );
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ errorBody: body }),
      '[MetaSender] Meta API error body',
    );
  });
});
