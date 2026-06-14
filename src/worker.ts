import 'dotenv/config';
import express from 'express';
import http from 'http';
import { config } from './lib/config';
import logger from './lib/logger';
import whatsAppWorker from './lib/queues/WhatsAppWorker';
import situatorEventsWorker from './lib/queues/SituatorEventsWorker';
import reviewWorker from './lib/queues/ReviewWorker';
import messageRetentionWorker from './lib/queues/MessageRetentionWorker';
import healthRouter from './routes/health';
import { registerGracefulShutdown } from './lib/shutdown';
import { registerProcessGuards } from './lib/processGuards';

registerProcessGuards();

const app = express();
app.use(healthRouter);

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
  closables: [whatsAppWorker, situatorEventsWorker, reviewWorker, messageRetentionWorker],
});
