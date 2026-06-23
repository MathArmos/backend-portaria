import { Worker, Job } from 'bullmq';
import redisConnection from '../redis';
import { MESSAGE_RETENTION_QUEUE } from './MessageRetentionQueue';
import { runRetentionPurge } from './MessageRetentionTask';
import { checkRetentionHeartbeatOnBoot } from './MessageRetentionHeartbeat';
import logger from '../logger';

const messageRetentionWorker = new Worker(
  MESSAGE_RETENTION_QUEUE,
  // GCR-10 / T15 — delegate to the shared purge unit so the BullMQ repeat path and
  // the /push/retention Scheduler path run byte-for-byte identical purge+heartbeat.
  async (_job: Job) => {
    await runRetentionPurge();
  },
  { connection: redisConnection, concurrency: 1 },
);

messageRetentionWorker.on('failed', (job, err) => {
  logger.error(
    { jobId: job?.id, err, alert: 'LGPD_RETENTION_PURGE_FAILED' },
    '[MessageRetentionWorker] Job failed — LGPD purge did not run',
  );
});

void checkRetentionHeartbeatOnBoot();

export default messageRetentionWorker;
