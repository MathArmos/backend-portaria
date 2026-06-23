import { Queue } from 'bullmq';
import { IJobPublisher } from './IJobPublisher';
import { WhatsAppJobData } from '../queues/WhatsAppQueue';
import { SituatorEventsJobData } from '../queues/SituatorEventsQueue';

// Default transport (QUEUE_TRANSPORT=bullmq). Thin wrapper over the existing queue
// singletons that reproduces today's `*.add` calls exactly (same job keys and
// payloads), so swapping producers onto IJobPublisher is a no-op behavior change.
export class BullMqPublisher implements IJobPublisher {
  constructor(
    private whatsAppQueue: Queue<WhatsAppJobData>,
    private situatorEventsQueue: Queue<SituatorEventsJobData>,
  ) {}

  async publishWhatsApp(job: WhatsAppJobData): Promise<void> {
    await this.whatsAppQueue.add(`msg:${job.wamid}`, job);
  }

  async publishSituator(job: SituatorEventsJobData): Promise<void> {
    await this.situatorEventsQueue.add('process-events', job);
  }
}

export default BullMqPublisher;
