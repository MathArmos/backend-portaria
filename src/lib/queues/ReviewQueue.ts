import { Queue } from 'bullmq';
import redisConnection from '../redis';
import { isBullMqTransport } from '../transport';

export interface ReviewJobData {
  phone: string;
  tenantId: string;
  sessionId: string;
  escalationId: string;
}

export const REVIEW_QUEUE = 'review-requests';

// GCR-19 — bullmq-only; under pubsub reviews are scheduled via Cloud Tasks
// (EscalationFactory), so this queue is never produced to. Skip creation to
// avoid an idle Redis connection. Consumers must treat the default as nullable.
const reviewQueue = isBullMqTransport()
  ? new Queue<ReviewJobData>(REVIEW_QUEUE, {
      connection: redisConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true,
        removeOnFail: {
          count: 50,
          age: parseInt(process.env.LGPD_RETENTION_SECONDS_FAILED_JOBS ?? '604800', 10),
        },
      },
    })
  : null;

export default reviewQueue;
