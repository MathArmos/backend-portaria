// GCR-10 / T15 — the BullMQ repeat purge must be scheduled ONLY under
// QUEUE_TRANSPORT=bullmq. Under pubsub the worker scales to zero and Cloud
// Scheduler drives /push/retention, so the repeat must not be registered.
// The cron `.add` runs at import as a side effect, so each case re-imports the
// module under jest.isolateModules with a freshly mutated process.env. bullmq is
// stubbed globally in src/__tests__/setup.ts (Queue instances expose a jest.fn add).

export {};

const PUBSUB_VARS = {
  PUBSUB_WHATSAPP_TOPIC: 'whatsapp-messages',
  PUBSUB_SITUATOR_TOPIC: 'situator-events',
  CLOUD_TASKS_QUEUE: 'review-requests',
  WORKER_PUSH_BASE_URL: 'https://guardian-worker.example.run.app',
  PUSH_OIDC_AUDIENCE: 'https://guardian-worker.example.run.app',
  PUSH_OIDC_SERVICE_ACCOUNT: 'push@guardian-prod.iam.gserviceaccount.com',
} as const;

describe('MessageRetentionQueue cron gating (GCR-10 / T15)', () => {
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

  const loadQueue = (): { add: jest.Mock } | null => {
    let queue: { add: jest.Mock } | null = null;

    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      queue = require('../MessageRetentionQueue').default;
    });

    return queue;
  };

  it('schedules the daily repeat purge under QUEUE_TRANSPORT=bullmq', () => {
    process.env.QUEUE_TRANSPORT = 'bullmq';

    const queue = loadQueue();

    expect(queue).not.toBeNull();
    expect(queue!.add).toHaveBeenCalledTimes(1);
    expect(queue!.add).toHaveBeenCalledWith('purge', {}, { repeat: { pattern: '0 3 * * *' } });
  });

  it('defaults to scheduling the repeat purge when QUEUE_TRANSPORT is unset', () => {
    const queue = loadQueue();

    expect(queue).not.toBeNull();
    expect(queue!.add).toHaveBeenCalledWith('purge', {}, { repeat: { pattern: '0 3 * * *' } });
  });

  it('does NOT create the queue under QUEUE_TRANSPORT=pubsub (Scheduler drives the purge, no Redis connection)', () => {
    // GCR-19 — under pubsub the queue isn't instantiated at all (was: created but
    // not scheduled), so no idle Redis connection is opened at import.
    process.env.QUEUE_TRANSPORT = 'pubsub';
    Object.assign(process.env, PUBSUB_VARS);

    const queue = loadQueue();

    expect(queue).toBeNull();
  });
});
