import { Worker, Job } from 'bullmq';
import redisConnection from '../redis';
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

console.log(`[WhatsAppWorker] Starting with concurrency=${concurrency}`);

whatsAppWorker.on('failed', (job, err) => {

  console.error(`[WhatsAppWorker] Job ${job?.id} failed: ${err.message}`);
});

export default whatsAppWorker;
