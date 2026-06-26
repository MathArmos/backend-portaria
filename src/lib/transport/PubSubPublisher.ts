import { PubSub } from '@google-cloud/pubsub';
import { IJobPublisher } from './IJobPublisher';
import { WhatsAppJobData } from '../queues/WhatsAppQueue';
import { SituatorEventsJobData } from '../queues/SituatorEventsQueue';

// QUEUE_TRANSPORT=pubsub. Publishes the same job-data payloads the worker handlers
// consume to the configured topics; a push subscription (OIDC) wakes the worker
// from zero. The worker push route (GCR-07/T13) decodes the Pub/Sub envelope back
// into the identical job-data object, so the handler is transport-agnostic.
export class PubSubPublisher implements IJobPublisher {
  constructor(
    private pubsub: PubSub,
    private whatsAppTopic: string,
    private situatorTopic: string,
  ) {}

  async publishWhatsApp(job: WhatsAppJobData): Promise<void> {
    await this.publish(this.whatsAppTopic, job);
  }

  async publishSituator(job: SituatorEventsJobData): Promise<void> {
    await this.publish(this.situatorTopic, job);
  }

  private async publish(topicName: string, payload: unknown): Promise<void> {
    const data = Buffer.from(JSON.stringify(payload));

    await this.pubsub.topic(topicName).publishMessage({ data });
  }
}

export default PubSubPublisher;
