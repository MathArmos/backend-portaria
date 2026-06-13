import { Worker, Job } from 'bullmq';
import redisConnection from '../redis';
import { REVIEW_QUEUE, ReviewJobData } from './ReviewQueue';
import { reviewDispatchService } from '../../modules/agent/review/factories/ReviewDispatchFactory';

const reviewWorker = new Worker<ReviewJobData>(
  REVIEW_QUEUE,
  async (job: Job<ReviewJobData>) => {

    await reviewDispatchService.dispatch(job.data);
  },
  { connection: redisConnection, concurrency: 5 },
);

console.log('[ReviewWorker] Started');

reviewWorker.on('failed', (job, err) => {

  console.error(`[ReviewWorker] Job ${job?.id} failed: ${err.message}`);
});

export default reviewWorker;
