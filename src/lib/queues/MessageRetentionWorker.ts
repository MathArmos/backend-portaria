import { Worker, Job } from 'bullmq';
import redisConnection from '../redis';
import { MESSAGE_RETENTION_QUEUE } from './MessageRetentionQueue';
import { messageRepository } from '../../modules/message/factories/MessageFactory';
import { recordPurgeSuccess, checkRetentionHeartbeatOnBoot } from './MessageRetentionHeartbeat';
import logger from '../logger';

const messageRetentionWorker = new Worker(
  MESSAGE_RETENTION_QUEUE,
  async (_job: Job) => {

    const count = await messageRepository.deleteExpired();

    await recordPurgeSuccess(count);

    logger.info({ deletedCount: count }, '[MessageRetentionWorker] Purged expired messages');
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
