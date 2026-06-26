import { CloudTasksClient } from '@google-cloud/tasks';
import type { IReviewScheduler } from '../../../shared/contracts/IReviewScheduler';
import type { ReviewJobData } from '../../../lib/queues/ReviewQueue';

export interface CloudTasksReviewSchedulerConfig {
  projectId: string;
  location: string;
  queue: string;
  workerPushBaseUrl: string;
  serviceAccountEmail: string;
  audience: string;
}

// GCR-09 — Cloud Tasks implementation of the IReviewScheduler port (used when
// QUEUE_TRANSPORT=pubsub). Mirrors the BullMQ `reviewQueue.add(..., { delay })`
// adapter: same ReviewJobData payload, same delay semantics (REVIEW_DELAY_HOURS),
// delivered as a scheduled HTTP POST to the worker's /push/review route with an
// OIDC token. EscalationService stays transport-agnostic.
export class CloudTasksReviewScheduler implements IReviewScheduler {
  constructor(
    private client: CloudTasksClient,
    private cfg: CloudTasksReviewSchedulerConfig,
  ) {}

  async schedule(job: ReviewJobData, delayMs: number): Promise<void> {
    const parent = this.client.queuePath(this.cfg.projectId, this.cfg.location, this.cfg.queue);

    const scheduleSeconds = Math.floor((Date.now() + delayMs) / 1000);

    await this.client.createTask({
      parent,
      task: {
        scheduleTime: { seconds: scheduleSeconds },
        httpRequest: {
          httpMethod: 'POST',
          url: `${this.cfg.workerPushBaseUrl}/push/review`,
          headers: { 'Content-Type': 'application/json' },
          body: Buffer.from(JSON.stringify(job)),
          oidcToken: {
            serviceAccountEmail: this.cfg.serviceAccountEmail,
            audience: this.cfg.audience,
          },
        },
      },
    });
  }
}

export default CloudTasksReviewScheduler;
