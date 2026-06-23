import { BullMqPublisher } from '../BullMqPublisher';
import { WhatsAppJobData } from '../../queues/WhatsAppQueue';
import { SituatorEventsJobData } from '../../queues/SituatorEventsQueue';
import { SituatorPersonEvent } from '../../../modules/situator/models/SituatorDTOs';

// GCR-07 — the BullMQ adapter must reproduce today's enqueue (job keys + payloads)
// exactly so swapping producers onto IJobPublisher under QUEUE_TRANSPORT=bullmq is
// a no-op behavior change.
describe('BullMqPublisher (GCR-07)', () => {
  const makeQueue = () => ({ add: jest.fn().mockResolvedValue({ id: 'job-1' }) });

  const whatsAppJob: WhatsAppJobData = {
    tenantId: '',
    phoneNumberId: 'pn-123',
    from: '5511999999999',
    wamid: 'wamid.ABC123',
    type: 'text',
    text: 'oi',
    timestamp: '1700000000',
    contactName: 'Ana',
  };

  const situatorJob: SituatorEventsJobData = {
    events: [{ type: 'person', subtype: 1, accountId: 42, personId: 7 } as SituatorPersonEvent],
  };

  it('publishWhatsApp enqueues with job key "msg:<wamid>" and the full job data', async () => {
    const wa = makeQueue();
    const sit = makeQueue();
    const publisher = new BullMqPublisher(wa as never, sit as never);

    await publisher.publishWhatsApp(whatsAppJob);

    expect(wa.add).toHaveBeenCalledTimes(1);
    expect(wa.add).toHaveBeenCalledWith('msg:wamid.ABC123', whatsAppJob);
    expect(sit.add).not.toHaveBeenCalled();
  });

  it('publishSituator enqueues with job key "process-events" and the events envelope', async () => {
    const wa = makeQueue();
    const sit = makeQueue();
    const publisher = new BullMqPublisher(wa as never, sit as never);

    await publisher.publishSituator(situatorJob);

    expect(sit.add).toHaveBeenCalledTimes(1);
    expect(sit.add).toHaveBeenCalledWith('process-events', situatorJob);
    expect(wa.add).not.toHaveBeenCalled();
  });
});
