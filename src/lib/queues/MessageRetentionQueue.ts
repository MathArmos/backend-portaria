import { Queue } from 'bullmq';
import redisConnection from '../redis';

export const MESSAGE_RETENTION_QUEUE = 'message-retention';

const messageRetentionQueue = new Queue(MESSAGE_RETENTION_QUEUE, {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: true,
    removeOnFail: 5,
  },
});

messageRetentionQueue.add(
  'purge',
  {},
  { repeat: { pattern: '0 3 * * *' } },
);

export default messageRetentionQueue;
