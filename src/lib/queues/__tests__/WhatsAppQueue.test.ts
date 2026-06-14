/**
 * GR-6.2 — WhatsAppQueue retry policy.
 *
 * Mock bullmq + the redis connection so importing the module does not open a
 * real Redis socket (also keeps the suite clean — see GR-7.5).
 */

let mockCapturedOptions: any;

jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation((_name: string, opts: any) => {
    mockCapturedOptions = opts;
    return { add: jest.fn() };
  }),
}));

jest.mock('../../redis', () => ({ __esModule: true, default: {} }));

describe('WhatsAppQueue — retry policy (GR-6)', () => {

  it('configures attempts:2 with a fixed 2s backoff', () => {
    jest.isolateModules(() => {
      require('../WhatsAppQueue');
    });

    expect(mockCapturedOptions?.defaultJobOptions?.attempts).toBe(2);
    expect(mockCapturedOptions?.defaultJobOptions?.backoff).toEqual({ type: 'fixed', delay: 2000 });
  });
});
