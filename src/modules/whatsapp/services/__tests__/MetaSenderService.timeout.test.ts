/**
 * GR-4.1 — MetaSenderService fetch timeout
 *
 * A hung Meta response must abort within the configured timeout instead of
 * stalling the worker forever. We exercise sendReadReceipt because it awaits
 * fetch directly and propagates the rejection (no internal catch).
 */

jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import MetaSenderService from '../MetaSenderService';

describe('MetaSenderService — fetch timeout (GR-4)', () => {

  let service: MetaSenderService;
  let fetchSpy: jest.SpyInstance;

  const TIMEOUT_MS = 5000;

  beforeAll(() => {
    process.env.META_PHONE_NUMBER_ID = 'test-phone-id';
    process.env.META_ACCESS_TOKEN = 'test-access-token';
    process.env.META_FETCH_TIMEOUT_MS = String(TIMEOUT_MS);
  });

  beforeEach(() => {
    jest.useFakeTimers();
    service = new MetaSenderService();
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('aborts a never-resolving fetch within the configured timeout window', async () => {
    // fetch only settles if the AbortController fires.
    fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(
      (_url: unknown, init?: unknown) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = (init as RequestInit | undefined)?.signal;
          signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );

    const promise = service.sendReadReceipt('wamid-1');
    promise.catch(() => {}); // prevent unhandled-rejection noise before assertion

    await jest.advanceTimersByTimeAsync(TIMEOUT_MS);

    await expect(promise).rejects.toThrow('aborted');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
