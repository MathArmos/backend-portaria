import type { ReviewJobData } from '../../lib/queues/ReviewQueue';

export interface IReviewScheduler {
  schedule(job: ReviewJobData, delayMs: number): Promise<void>;
}
