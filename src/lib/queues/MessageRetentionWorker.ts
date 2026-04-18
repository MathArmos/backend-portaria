import { Worker, Job } from 'bullmq';
import redisConnection from '../redis';
import { MESSAGE_RETENTION_QUEUE } from './MessageRetentionQueue';
import { messageRepository } from '../../modules/message/factories/MessageFactory';
import logger from '../logger';

const messageRetentionWorker = new Worker(
  MESSAGE_RETENTION_QUEUE,
  async (_job: Job) => {

    const count = await messageRepository.deleteExpired();

    logger.info({ deletedCount: count }, '[MessageRetentionWorker] Purged expired messages');
  },
  { connection: redisConnection, concurrency: 1 },
);

messageRetentionWorker.on('failed', (job, err) => {

  logger.error({ jobId: job?.id, err }, '[MessageRetentionWorker] Job failed');
});

export default messageRetentionWorker;
