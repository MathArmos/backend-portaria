import { Queue } from 'bullmq';
import redisConnection from '../redis';

export interface ReviewJobData {
  phone: string;
  tenantId: string;
  sessionId: string;
  escalationId: string;
}

export const REVIEW_QUEUE = 'review-requests';

const reviewQueue = new Queue<ReviewJobData>(REVIEW_QUEUE, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: true,
    removeOnFail: 50,
  },
});

export default reviewQueue;
