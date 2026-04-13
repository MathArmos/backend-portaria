import { Worker, Job } from 'bullmq';
import redisConnection from '../redis';
import logger from '../logger';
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

  logger.error({ jobId: job?.id, err: err.message }, '[SituatorEventsWorker] Job failed');
});

export default situatorEventsWorker;
