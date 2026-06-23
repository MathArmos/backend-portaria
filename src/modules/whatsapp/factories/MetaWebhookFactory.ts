import MetaWebhookService from '../services/MetaWebhookService';
import MetaWebhookController from '../controllers/MetaWebhookController';
import MetaSenderService from '../services/MetaSenderService';
import redisConnection from '../../../lib/redis';
import { makeJobPublisher } from '../../../lib/transport/JobPublisherFactory';

const metaSenderService = new MetaSenderService();
const metaWebhookService = new MetaWebhookService(
  redisConnection,
  metaSenderService,
  makeJobPublisher(),
);
const metaWebhookController = new MetaWebhookController(metaWebhookService);

export { metaWebhookController };
