import { PubSubPublisher } from '../PubSubPublisher';
import { WhatsAppJobData } from '../../queues/WhatsAppQueue';
import { SituatorEventsJobData } from '../../queues/SituatorEventsQueue';
import { SituatorPersonEvent } from '../../../modules/situator/models/SituatorDTOs';

// GCR-07 — the Pub/Sub adapter must publish to the configured topic the SAME
// payload shape the worker handler consumes, so a job is byte-for-byte equivalent
// across transports.
describe('PubSubPublisher (GCR-07)', () => {
  const WHATSAPP_TOPIC = 'whatsapp-messages';
  const SITUATOR_TOPIC = 'situator-events';

  const buildPubSubMock = () => {
    const publishMessage = jest.fn().mockResolvedValue('message-id-1');
    const topic = jest.fn().mockReturnValue({ publishMessage });

    return { pubsub: { topic } as never, topic, publishMessage };
  };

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

  it('publishWhatsApp publishes the JSON job to the WhatsApp topic', async () => {
    const { pubsub, topic, publishMessage } = buildPubSubMock();
    const publisher = new PubSubPublisher(pubsub, WHATSAPP_TOPIC, SITUATOR_TOPIC);

    await publisher.publishWhatsApp(whatsAppJob);

    expect(topic).toHaveBeenCalledWith(WHATSAPP_TOPIC);
    expect(publishMessage).toHaveBeenCalledTimes(1);

    const { data } = publishMessage.mock.calls[0][0] as { data: Buffer };
    expect(JSON.parse(data.toString())).toEqual(whatsAppJob);
  });

  it('publishSituator publishes the JSON events envelope to the Situator topic', async () => {
    const { pubsub, topic, publishMessage } = buildPubSubMock();
    const publisher = new PubSubPublisher(pubsub, WHATSAPP_TOPIC, SITUATOR_TOPIC);

    await publisher.publishSituator(situatorJob);

    expect(topic).toHaveBeenCalledWith(SITUATOR_TOPIC);

    const { data } = publishMessage.mock.calls[0][0] as { data: Buffer };
    expect(JSON.parse(data.toString())).toEqual(situatorJob);
  });
});
