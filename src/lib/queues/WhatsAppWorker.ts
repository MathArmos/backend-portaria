import { Worker, Job } from 'bullmq';
import redisConnection from '../redis';
import logger from '../logger';
import { WHATSAPP_QUEUE, WhatsAppJobData } from './WhatsAppQueue';
import { conversationService } from '../../modules/agent/factories/AgentFactory';

const concurrency = parseInt(process.env.WHATSAPP_WORKER_CONCURRENCY ?? '10', 10);

const whatsAppWorker = new Worker<WhatsAppJobData>(
  WHATSAPP_QUEUE,
  async (job: Job<WhatsAppJobData>) => {

    await conversationService.processMessage(job.data);
  },
  { connection: redisConnection, concurrency, lockDuration: 120_000 },
);

logger.info({ concurrency }, '[WhatsAppWorker] Starting');

whatsAppWorker.on('failed', async (job, err) => {

  logger.error({ jobId: job?.id, err: err.message }, '[WhatsAppWorker] Job failed');
  if (job?.data) {
    await conversationService.escalateFailedJob(job.data);
  }
});

export default whatsAppWorker;
