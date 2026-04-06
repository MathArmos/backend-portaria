import {
  SituatorWebhookEvent,
  SituatorAccessEvent,
  SituatorOccurrenceEvent,
  SituatorPersonEvent,
  SituatorAccessDirection,
} from '../models/SituatorDTOs';

class SituatorWebhookService {

  async processEvents(events: SituatorWebhookEvent[]): Promise<void> {

    for (const event of events) {
      await this.processEvent(event);
    }
  }

  private async processEvent(event: SituatorWebhookEvent): Promise<void> {

    switch (event.type) {
      case 'access':
        await this.handleAccessEvent(event);
        break;
      case 'occurrence':
        await this.handleOccurrenceEvent(event);
        break;
      case 'person':
        await this.handlePersonEvent(event);
        break;
      default:
        // Other event types (scheduling, unit, zone, etc.) are not processed in this phase.
        console.log(`[SituatorWebhook] Unhandled event type: ${event.type}`);
    }
  }

  private async handleAccessEvent(event: SituatorAccessEvent): Promise<void> {

    if (event.authorized && event.direction === SituatorAccessDirection.ENTRY) {
      // TODO (Fase 3): notify resident via WhatsApp that visitor was granted entry.
      console.log(`[SituatorWebhook] Authorized entry — accountId=${event.accountId}, personId=${event.personId ?? 'unknown'}`);
      return;
    }

    if (!event.authorized) {
      // TODO (Fase 3): log denied access for audit trail.
      console.log(`[SituatorWebhook] Denied access — accountId=${event.accountId}, direction=${event.direction}`);
    }
  }

  private async handleOccurrenceEvent(event: SituatorOccurrenceEvent): Promise<void> {

    // TODO (Fase 4): trigger escalation for panic/emergency eventIds.
    console.log(`[SituatorWebhook] Occurrence event — accountId=${event.accountId}, eventId=${event.eventId}, subtype=${event.subtype}`);
  }

  private async handlePersonEvent(event: SituatorPersonEvent): Promise<void> {

    if (event.subtype === 2) {
      // TODO (Fase 4): sync resident data in Guardian when person is updated in Situator.
      console.log(`[SituatorWebhook] Person updated — accountId=${event.accountId}, personId=${event.personId}`);
      return;
    }

    console.log(`[SituatorWebhook] Person event — accountId=${event.accountId}, personId=${event.personId}, subtype=${event.subtype}`);
  }
}

export default SituatorWebhookService;
