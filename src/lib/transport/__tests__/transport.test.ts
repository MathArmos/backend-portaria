// GCR-08 — queue transport selector. Validation lives in config.ts (evaluated at
// import), so each case re-imports the module under jest.isolateModules with a
// freshly mutated process.env.

const PUBSUB_VARS = {
  PUBSUB_WHATSAPP_TOPIC: 'whatsapp-messages',
  PUBSUB_SITUATOR_TOPIC: 'situator-events',
  CLOUD_TASKS_QUEUE: 'review-requests',
  WORKER_PUSH_BASE_URL: 'https://guardian-worker.example.run.app',
  PUSH_OIDC_AUDIENCE: 'https://guardian-worker.example.run.app',
  PUSH_OIDC_SERVICE_ACCOUNT: 'push@guardian-demo.iam.gserviceaccount.com',
} as const;

describe('transport selector — getQueueTransport (GCR-08)', () => {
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

  const loadSelector = (): typeof import('../index') => {
    let mod!: typeof import('../index');

    jest.isolateModules(() => {
      mod = require('../index') as typeof import('../index');
    });

    return mod;
  };

  it('defaults to bullmq when QUEUE_TRANSPORT is unset (no behavior change)', () => {
    const { getQueueTransport, isBullMqTransport, isPubSubTransport } = loadSelector();

    expect(getQueueTransport()).toBe('bullmq');
    expect(isBullMqTransport()).toBe(true);
    expect(isPubSubTransport()).toBe(false);
  });

  it('resolves bullmq when QUEUE_TRANSPORT=bullmq is explicit', () => {
    process.env.QUEUE_TRANSPORT = 'bullmq';

    expect(loadSelector().getQueueTransport()).toBe('bullmq');
  });

  it('resolves pubsub when QUEUE_TRANSPORT=pubsub and all push vars are set', () => {
    process.env.QUEUE_TRANSPORT = 'pubsub';
    Object.assign(process.env, PUBSUB_VARS);

    const { getQueueTransport, isPubSubTransport, isBullMqTransport } = loadSelector();

    expect(getQueueTransport()).toBe('pubsub');
    expect(isPubSubTransport()).toBe(true);
    expect(isBullMqTransport()).toBe(false);
  });

  it('fails fast at boot on an invalid QUEUE_TRANSPORT value', () => {
    process.env.QUEUE_TRANSPORT = 'kafka';

    expect(() => loadSelector()).toThrow('QUEUE_TRANSPORT must be one of: bullmq, pubsub');
  });

  it('fails fast when QUEUE_TRANSPORT=pubsub but a required push var is missing', () => {
    process.env.QUEUE_TRANSPORT = 'pubsub';
    Object.assign(process.env, PUBSUB_VARS);
    delete process.env.PUBSUB_WHATSAPP_TOPIC;

    expect(() => loadSelector()).toThrow(
      'Missing required environment variable for QUEUE_TRANSPORT=pubsub: PUBSUB_WHATSAPP_TOPIC',
    );
  });
});
