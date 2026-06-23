import { Queue } from 'bullmq';
import redisConnection from '../redis';
import { isBullMqTransport } from '../transport';

export const MESSAGE_RETENTION_QUEUE = 'message-retention';

const messageRetentionQueue = new Queue(MESSAGE_RETENTION_QUEUE, {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: true,
    removeOnFail: 5,
  },
});

// GCR-10 / T15 — only the BullMQ transport schedules the purge via a repeat job.
// Under QUEUE_TRANSPORT=pubsub the worker scales to zero and Cloud Scheduler POSTs
// /push/retention instead, so registering the repeat here would double-schedule
// the LGPD purge (and pin a Redis-backed cron the pubsub deployment is removing).
if (isBullMqTransport()) {
  messageRetentionQueue.add('purge', {}, { repeat: { pattern: '0 3 * * *' } });
}

export default messageRetentionQueue;
