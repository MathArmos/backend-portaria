const required = (name: string, minLength?: number): string => {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  if (minLength && value.length < minLength) {
    throw new Error(`Environment variable ${name} must be at least ${minLength} characters long`);
  }

  return value;
};

const requiredIntMin = (name: string, defaultValue: number, min: number, max?: number): number => {
  const raw = process.env[name] ?? String(defaultValue);
  const value = parseInt(raw, 10);
  if (Number.isNaN(value)) {
    throw new Error(`Environment variable ${name} must be a valid integer`);
  }
  if (value < min) {
    throw new Error(`${name} must be at least ${min} (LGPD floor)`);
  }
  if (max !== undefined && value > max) {
    throw new Error(`${name} must be at most ${max} (LGPD ceiling)`);
  }
  return value;
};

// F3 — queue transport (GCR-08). `bullmq` (default) keeps today's pull-based
// behavior; `pubsub` routes producers/consumers through GCP push (Pub/Sub +
// Cloud Tasks + Cloud Scheduler) so the worker can scale to zero.
export type QueueTransport = 'bullmq' | 'pubsub';

const VALID_QUEUE_TRANSPORTS: readonly QueueTransport[] = ['bullmq', 'pubsub'];

const resolveQueueTransport = (name: string): QueueTransport => {
  const raw = process.env[name] ?? 'bullmq';

  if (!VALID_QUEUE_TRANSPORTS.includes(raw as QueueTransport)) {
    throw new Error(
      `Environment variable ${name} must be one of: ${VALID_QUEUE_TRANSPORTS.join(', ')}`,
    );
  }

  return raw as QueueTransport;
};

// Required only when QUEUE_TRANSPORT=pubsub. Under bullmq (default) these GCP
// push identifiers are unused, so a bullmq deployment must not be forced to set
// them; under pubsub they are operationally critical → fail fast at boot.
const requiredForPubSub = (name: string, transport: QueueTransport): string => {
  const value = process.env[name];

  if (transport === 'pubsub' && !value) {
    throw new Error(`Missing required environment variable for QUEUE_TRANSPORT=pubsub: ${name}`);
  }

  return value ?? '';
};

const queueTransport = resolveQueueTransport('QUEUE_TRANSPORT');

export const config = {
  jwtSecret: required('JWT_SECRET', 32),
  adminSecret: required('ADMIN_SECRET'),
  situatorWebhookToken: required('SITUATOR_WEBHOOK_TOKEN'),
  situatorToken: required('SITUATOR_TOKEN'),
  situatorBaseUrl: required('SITUATOR_BASE_URL'),
  lgpdRetentionDaysMessages: requiredIntMin('LGPD_RETENTION_DAYS_MESSAGES', 90, 30, 3650),
  // Operationally critical vars (GR-1): fail fast at boot instead of silently
  // discarding messages at runtime. Consumers keep their own lazy guards (defense in depth).
  tenantId: required('TENANT_ID'),
  metaAppSecret: required('META_APP_SECRET'),
  metaAccessToken: required('META_ACCESS_TOKEN'),
  metaPhoneNumberId: required('META_PHONE_NUMBER_ID'),
  gcpProjectId: required('GCP_PROJECT_ID'),
  gcsBucket: required('GCS_BUCKET'),
  geminiModel: required('GEMINI_MODEL'),
  // F3 — push transport config (GCR-08). All pubsub-only fields are validated
  // lazily: empty under bullmq, required under pubsub (see requiredForPubSub).
  queueTransport,
  pubsub: {
    whatsappTopic: requiredForPubSub('PUBSUB_WHATSAPP_TOPIC', queueTransport),
    situatorTopic: requiredForPubSub('PUBSUB_SITUATOR_TOPIC', queueTransport),
  },
  cloudTasks: {
    queue: requiredForPubSub('CLOUD_TASKS_QUEUE', queueTransport),
    location: process.env.CLOUD_TASKS_LOCATION ?? 'southamerica-east1',
    workerPushBaseUrl: requiredForPubSub('WORKER_PUSH_BASE_URL', queueTransport),
  },
  pushOidc: {
    audience: requiredForPubSub('PUSH_OIDC_AUDIENCE', queueTransport),
    serviceAccount: requiredForPubSub('PUSH_OIDC_SERVICE_ACCOUNT', queueTransport),
  },
};
