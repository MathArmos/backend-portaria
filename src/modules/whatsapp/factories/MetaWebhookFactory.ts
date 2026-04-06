import MetaWebhookService from '../services/MetaWebhookService';
import MetaWebhookController from '../controllers/MetaWebhookController';
import redisConnection from '../../../lib/redis';
import whatsAppQueue from '../../../lib/queues/WhatsAppQueue';

const metaWebhookService = new MetaWebhookService(redisConnection, whatsAppQueue);
const metaWebhookController = new MetaWebhookController(metaWebhookService);

export { metaWebhookController };
