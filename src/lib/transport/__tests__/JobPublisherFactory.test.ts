// GCR-07 / T14 — makeJobPublisher picks the adapter from QUEUE_TRANSPORT. Both
// config validation and the transport selector are import-time, so each case
// re-imports the factory under jest.isolateModules with a freshly mutated
// process.env and constructs the publisher inside the same isolated registry
// (the factory requires its adapters lazily — they must resolve to the modules
// captured in the same isolate block for `instanceof` to hold).

// Module marker: makes top-level declarations (e.g. PUBSUB_VARS) module-scoped
// instead of global, so ts-jest does not collide them with transport.test.ts.
export {};

jest.mock('@google-cloud/pubsub', () => ({
  __esModule: true,
  PubSub: jest.fn().mockImplementation(() => ({ topic: jest.fn() })),
}));

const PUBSUB_VARS = {
  PUBSUB_WHATSAPP_TOPIC: 'whatsapp-messages',
  PUBSUB_SITUATOR_TOPIC: 'situator-events',
  CLOUD_TASKS_QUEUE: 'review-requests',
  WORKER_PUSH_BASE_URL: 'https://guardian-worker.example.run.app',
  PUSH_OIDC_AUDIENCE: 'https://guardian-worker.example.run.app',
  PUSH_OIDC_SERVICE_ACCOUNT: 'push@guardian-prod.iam.gserviceaccount.com',
} as const;

interface Loaded {
  publisher: unknown;
  BullMqPublisher: unknown;
  PubSubPublisher: unknown;
}

describe('makeJobPublisher (GCR-07 / T14)', () => {
  const managedKeys = ['QUEUE_TRANSPORT', ...Object.keys(PUBSUB_VARS)];
  const snapshot: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of managedKeys) {
      snapshot[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of managedKeys) {
      if (snapshot[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = snapshot[key];
      }
    }
  });

  const load = (): Loaded => {
    const result = {} as Loaded;

    jest.isolateModules(() => {
      /* eslint-disable @typescript-eslint/no-require-imports */
      const { makeJobPublisher } = require('../JobPublisherFactory');
      result.BullMqPublisher = require('../BullMqPublisher').BullMqPublisher;
      result.PubSubPublisher = require('../PubSubPublisher').PubSubPublisher;
      /* eslint-enable @typescript-eslint/no-require-imports */
      result.publisher = makeJobPublisher();
    });

    return result;
  };

  it('defaults to BullMqPublisher when QUEUE_TRANSPORT is unset (no behavior change)', () => {
    const { publisher, BullMqPublisher } = load();

    expect(publisher).toBeInstanceOf(BullMqPublisher as new (...args: never[]) => unknown);
  });

  it('returns BullMqPublisher when QUEUE_TRANSPORT=bullmq', () => {
    process.env.QUEUE_TRANSPORT = 'bullmq';

    const { publisher, BullMqPublisher } = load();

    expect(publisher).toBeInstanceOf(BullMqPublisher as new (...args: never[]) => unknown);
  });

  it('returns PubSubPublisher when QUEUE_TRANSPORT=pubsub (push path)', () => {
    process.env.QUEUE_TRANSPORT = 'pubsub';
    Object.assign(process.env, PUBSUB_VARS);

    const { publisher, PubSubPublisher } = load();

    expect(publisher).toBeInstanceOf(PubSubPublisher as new (...args: never[]) => unknown);
  });
});
