import MetaWebhookService from '../services/MetaWebhookService';
import MetaWebhookController from '../controllers/MetaWebhookController';
import MetaSenderService from '../services/MetaSenderService';
import redisConnection from '../../../lib/redis';
import { makeJobPublisher } from '../../../lib/transport/JobPublisherFactory';
import { PrismaMarkerStore } from '../../../lib/markers/PrismaMarkerStore';
import { prisma } from '../../../database/prisma';

const metaSenderService = new MetaSenderService();
const metaWebhookService = new MetaWebhookService(
  new PrismaMarkerStore(prisma),
  redisConnection,
  metaSenderService,
  makeJobPublisher(),
);
const metaWebhookController = new MetaWebhookController(metaWebhookService);

export { metaWebhookController };
