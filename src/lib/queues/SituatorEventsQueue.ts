import { Queue } from 'bullmq';
import redisConnection from '../redis';
import { isBullMqTransport } from '../transport';
import { SituatorWebhookEvent } from '../../modules/situator/models/SituatorDTOs';

export interface SituatorEventsJobData {
  events: SituatorWebhookEvent[];
}

export const SITUATOR_EVENTS_QUEUE = 'situator-events';

// GCR-19 — bullmq-only; under pubsub Situator events arrive via push, so this
// queue is never produced to. Skip creation to avoid an idle Redis connection.
// Consumers must treat the default as nullable.
const situatorEventsQueue = isBullMqTransport()
  ? new Queue<SituatorEventsJobData>(SITUATOR_EVENTS_QUEUE, {
      connection: redisConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true,
        removeOnFail: {
          count: 5,
          age: parseInt(process.env.LGPD_RETENTION_SECONDS_FAILED_JOBS ?? '604800', 10),
        },
      },
    })
  : null;

export default situatorEventsQueue;
