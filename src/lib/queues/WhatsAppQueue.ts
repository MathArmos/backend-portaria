import { Queue } from 'bullmq';
import redisConnection from '../redis';
import { MetaMessageType } from '../../modules/whatsapp/models/MetaDTOs';

export interface WhatsAppJobData {
  tenantId: string;
  phoneNumberId: string;
  from: string;
  wamid: string;
  type: MetaMessageType;
  text?: string;
  timestamp: string;
  contactName?: string;
}

export const WHATSAPP_QUEUE = 'whatsapp-messages';

const whatsAppQueue = new Queue<WhatsAppJobData>(WHATSAPP_QUEUE, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: true,
    removeOnFail: 100,
  },
});

export default whatsAppQueue;