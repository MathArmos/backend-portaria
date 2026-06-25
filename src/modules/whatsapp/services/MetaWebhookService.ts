import crypto from 'crypto';
import { Redis } from 'ioredis';
import { MetaWebhookPayload } from '../models/MetaDTOs';
import { WhatsAppJobData } from '../../../lib/queues/WhatsAppQueue';
import { IJobPublisher } from '../../../lib/transport/IJobPublisher';
import { IMarkerStore } from '../../../lib/markers/IMarkerStore';
import logger from '../../../lib/logger';
import MetaSenderService from './MetaSenderService';

class MetaWebhookService {
  constructor(
    private markerStore: IMarkerStore,
    private redis: Redis,
    private metaSenderService: MetaSenderService,
    private publisher: IJobPublisher,
  ) {}

  validateSignature(rawBody: Buffer, signature: string): boolean {
    const secret = process.env.META_APP_SECRET;

    if (!secret) {
      logger.error('[MetaWebhook] META_APP_SECRET is not set');
      return false;
    }

    const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;

    if (signature.length !== expected.length) {
      return false;
    }

    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  }

  async handleIncoming(payload: MetaWebhookPayload): Promise<void> {
    for (const entry of payload.entry) {
      for (const change of entry.changes) {
        if (change.field !== 'messages') continue;

        const { metadata, messages = [], statuses = [] } = change.value;

        for (const message of messages) {
          // Anti-dedup: skip if wamid already processed (24h TTL)
          const tenantId = process.env.TENANT_ID ?? '';
          const isNew = await this.markerStore.setIfAbsent(tenantId, `wamid:${message.id}`, 86400);

          if (!isNew) {
            logger.info({ wamid: message.id }, '[MetaWebhook] Duplicate wamid — skipping');
            continue;
          }

          // Rate limiting: sliding window per phone — read env lazily so tests can override
          const RATE_LIMIT_MAX = parseInt(process.env.RATE_LIMIT_MAX_MESSAGES ?? '20', 10);
          const RATE_LIMIT_WINDOW_MS =
            parseInt(process.env.RATE_LIMIT_WINDOW_SECONDS ?? '60', 10) * 1000;

          let rateLimited = false;

          try {
            const rateLimitKey = `rate:phone:${message.from}`;
            const now = Date.now();
            const windowStart = now - RATE_LIMIT_WINDOW_MS;

            await this.redis.zremrangebyscore(rateLimitKey, 0, windowStart);
            const count = await this.redis.zcard(rateLimitKey);

            if (count >= RATE_LIMIT_MAX) {
              logger.warn(
                { phone: message.from },
                '[MetaWebhook] Rate limit exceeded — notifying user',
              );

              // Fire-and-forget: the notify is a Meta API call and must not couple
              // webhook (200) latency to Meta send latency (GR-2.2).
              this.metaSenderService
                .sendText(
                  message.from,
                  'Você enviou muitas mensagens em pouco tempo. Aguarde um momento antes de continuar.',
                )
                .catch((err: unknown) => {
                  logger.warn(
                    { err, phone: message.from },
                    '[MetaWebhook] Rate-limit notify failed',
                  );
                });

              rateLimited = true;
            } else {
              await this.redis.zadd(rateLimitKey, now, message.id);
              await this.redis.expire(rateLimitKey, Math.ceil(RATE_LIMIT_WINDOW_MS / 1000) + 1);
            }
          } catch (err) {
            logger.warn(
              { err, phone: message.from },
              '[MetaWebhook] Rate-limit Redis error — failing open',
            );
          }

          if (rateLimited) continue;

          // Extract text content
          const text = message.type === 'text' ? message.text?.body : undefined;

          // Resolve contact name if available
          const contact = change.value.contacts?.find((c) => c.wa_id === message.from);
          const contactName = contact?.profile.name?.slice(0, 255);

          const jobData: WhatsAppJobData = {
            tenantId: '', // resolved from env in ConversationService
            phoneNumberId: metadata.phone_number_id,
            from: message.from,
            wamid: message.id,
            type: message.type,
            text,
            timestamp: message.timestamp,
            contactName,
          };

          await this.publisher.publishWhatsApp(jobData);

          logger.info({ wamid: message.id, from: message.from }, '[MetaWebhook] Enqueued');
        }

        for (const status of statuses) {
          // TODO (Fase 3): update message delivery status in DB.
          logger.info({ id: status.id, status: status.status }, '[MetaWebhook] Status update');
        }
      }
    }
  }
}

export default MetaWebhookService;
