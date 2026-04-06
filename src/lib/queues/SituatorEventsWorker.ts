import { Worker, Job } from 'bullmq';
import redisConnection from '../redis';
import SituatorWebhookService from '../../modules/situator/services/SituatorWebhookService';
import { SITUATOR_EVENTS_QUEUE, SituatorEventsJobData } from './SituatorEventsQueue';

const situatorWebhookService = new SituatorWebhookService();

const situatorEventsWorker = new Worker<SituatorEventsJobData>(
  SITUATOR_EVENTS_QUEUE,
  async (job: Job<SituatorEventsJobData>) => {

    await situatorWebhookService.processEvents(job.data.events);
  },
  { connection: redisConnection },
);

situatorEventsWorker.on('failed', (job, err) => {

  console.error(`[SituatorEventsWorker] Job ${job?.id} failed: ${err.message}`);
});

export default situatorEventsWorker;
