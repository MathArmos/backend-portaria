import MetaWebhookService from '../services/MetaWebhookService';
import MetaWebhookController from '../controllers/MetaWebhookController';
import MetaSenderService from '../services/MetaSenderService';
import redisConnection from '../../../lib/redis';
import whatsAppQueue from '../../../lib/queues/WhatsAppQueue';

const metaSenderService = new MetaSenderService();
const metaWebhookService = new MetaWebhookService(
  redisConnection,
  metaSenderService,
  whatsAppQueue,
);
const metaWebhookController = new MetaWebhookController(metaWebhookService);

export { metaWebhookController };
