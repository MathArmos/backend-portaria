import 'dotenv/config';
import express from 'express';
import http from 'http';
import { config } from './lib/config';
import logger from './lib/logger';
import healthRouter from './routes/health';
import { createPushRouter, PushHandlers } from './routes/push';
import { isPubSubTransport } from './lib/transport';
import { registerGracefulShutdown } from './lib/shutdown';
import { registerProcessGuards } from './lib/processGuards';

registerProcessGuards();

const app = express();
app.use(express.json());
app.use(healthRouter);

const closables: Array<{ close: () => Promise<void> }> = [];

if (isPubSubTransport()) {
  // QUEUE_TRANSPORT=pubsub — the worker wakes on push (Pub/Sub / Cloud Tasks /
  // Cloud Scheduler) and runs the same service handlers the BullMQ workers ran.
  // Require the factories lazily so bullmq deployments don't pay for them.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { conversationService } = require('./modules/agent/factories/AgentFactory');
  const {
    reviewDispatchService,
  } = require('./modules/agent/review/factories/ReviewDispatchFactory');
  const { messageRepository } = require('./modules/message/factories/MessageFactory');
  const { recordPurgeSuccess } = require('./lib/queues/MessageRetentionHeartbeat');
  const SituatorWebhookService =
    require('./modules/situator/services/SituatorWebhookService').default;
  /* eslint-enable @typescript-eslint/no-require-imports */

  const situatorWebhookService = new SituatorWebhookService();

  const pushHandlers: PushHandlers = {
    processWhatsApp: (job) => conversationService.processMessage(job),
    processSituator: (job) => situatorWebhookService.processEvents(job.events),
    dispatchReview: (job) => reviewDispatchService.dispatch(job),
    purgeRetention: async () => {
      const count: number = await messageRepository.deleteExpired();

      await recordPurgeSuccess(count);
    },
  };

  app.use(createPushRouter(pushHandlers));

  logger.info('[Worker] QUEUE_TRANSPORT=pubsub — push routes mounted; BullMQ workers disabled');
} else {
  // QUEUE_TRANSPORT=bullmq (default) — start the four pull-based workers. They
  // self-start on import, so require them only on this path.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const whatsAppWorker = require('./lib/queues/WhatsAppWorker').default;
  const situatorEventsWorker = require('./lib/queues/SituatorEventsWorker').default;
  const reviewWorker = require('./lib/queues/ReviewWorker').default;
  const messageRetentionWorker = require('./lib/queues/MessageRetentionWorker').default;
  /* eslint-enable @typescript-eslint/no-require-imports */

  closables.push(whatsAppWorker, situatorEventsWorker, reviewWorker, messageRetentionWorker);

  logger.info('[Worker] QUEUE_TRANSPORT=bullmq — 4 BullMQ workers started');
}

const PORT = process.env.PORT ?? '3000';
const httpServer = http.createServer(app);

httpServer.listen(PORT, () => {
  logger.info({ port: PORT }, '[Worker] Health server listening');
});

logger.info(
  { lgpdRetentionDays: config.lgpdRetentionDaysMessages },
  '[Worker] LGPD message retention window (days)',
);

registerGracefulShutdown({
  httpServer,
  closables,
});
