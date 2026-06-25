import crypto from 'crypto';
import { MetaWebhookPayload } from '../models/MetaDTOs';
import { WhatsAppJobData } from '../../../lib/queues/WhatsAppQueue';
import { IJobPublisher } from '../../../lib/transport/IJobPublisher';
import { IMarkerStore } from '../../../lib/markers/IMarkerStore';
import { IRateLimitStore } from '../../../lib/ratelimit/IRateLimitStore';
import logger from '../../../lib/logger';
import MetaSenderService from './MetaSenderService';

class MetaWebhookService {
  constructor(
    private markerStore: IMarkerStore,
    private rateLimitStore: IRateLimitStore,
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
          const RATE_LIMIT_WINDOW_SEC = parseInt(process.env.RATE_LIMIT_WINDOW_SECONDS ?? '60', 10);

          let allowed = true;

          try {
            allowed = await this.rateLimitStore.isAllowed(
              tenantId,
              `rate:phone:${message.from}`,
              RATE_LIMIT_MAX,
              RATE_LIMIT_WINDOW_SEC,
            );
          } catch (err) {
            // Defense-in-depth: the store fails open internally, but never let a
            // store fault wedge the webhook (GR-2.2 fail-open posture).
            logger.warn(
              { err, phone: message.from },
              '[MetaWebhook] Rate-limit store error — failing open',
            );
            allowed = true;
          }

          if (!allowed) {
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
                logger.warn({ err, phone: message.from }, '[MetaWebhook] Rate-limit notify failed');
              });

            continue;
          }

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
