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
    // GR-6: one retry for pre-send infra failures (Redis/DB). Safe because
    // ConversationService sets a `replied:${wamid}` marker right after the
    // user-facing dispatch and short-circuits on it, so a post-send failure
    // never re-sends. Final failure still triggers escalateFailedJob.
    attempts: 2,
    backoff: { type: 'fixed', delay: 2000 },
    removeOnComplete: true,
    removeOnFail: {
      count: 100,
      age: parseInt(process.env.LGPD_RETENTION_SECONDS_FAILED_JOBS ?? '604800', 10),
    },
  },
});

export default whatsAppQueue;
