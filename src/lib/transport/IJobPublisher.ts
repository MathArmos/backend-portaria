import { WhatsAppJobData } from '../queues/WhatsAppQueue';
import { SituatorEventsJobData } from '../queues/SituatorEventsQueue';

// GCR-07 — transport-agnostic "enqueue a job" seam. Producers (MetaWebhookService,
// SituatorWebhookController) depend on this port, not on BullMQ or Pub/Sub, so the
// QUEUE_TRANSPORT switch picks the adapter without touching producer logic.
// The payload shapes are the same job-data interfaces the worker handlers consume,
// so a job is byte-for-byte equivalent regardless of transport.
export interface IJobPublisher {
  publishWhatsApp(job: WhatsAppJobData): Promise<void>;
  publishSituator(job: SituatorEventsJobData): Promise<void>;
}
