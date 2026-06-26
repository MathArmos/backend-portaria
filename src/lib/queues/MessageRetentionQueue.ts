import { Queue } from 'bullmq';
import redisConnection from '../redis';
import { isBullMqTransport } from '../transport';

export const MESSAGE_RETENTION_QUEUE = 'message-retention';

// GCR-10 / T15 — only the BullMQ transport schedules the purge via a repeat job.
// Under QUEUE_TRANSPORT=pubsub the worker scales to zero and Cloud Scheduler POSTs
// /push/retention instead, so registering the repeat here would double-schedule
// the LGPD purge. GCR-19 — also skip creating the queue entirely under pubsub so
// it doesn't open an idle Redis connection. Consumers treat the default as nullable.
const messageRetentionQueue = isBullMqTransport()
  ? new Queue(MESSAGE_RETENTION_QUEUE, {
      connection: redisConnection,
      defaultJobOptions: {
        removeOnComplete: true,
        removeOnFail: 5,
      },
    })
  : null;

if (messageRetentionQueue) {
  messageRetentionQueue.add('purge', {}, { repeat: { pattern: '0 3 * * *' } });
}

export default messageRetentionQueue;
