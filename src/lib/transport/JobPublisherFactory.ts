import { IJobPublisher } from './IJobPublisher';
import { isPubSubTransport } from './index';
import { config } from '../config';

// GCR-07 / T14 — selects the publish transport at construction time. Each adapter
// and its heavy dependency is required lazily per branch so a bullmq deployment
// never instantiates the Pub/Sub client and a pubsub deployment never imports the
// BullMQ queue singletons (which open Redis connections on import). Mirrors the
// transport gate in src/worker.ts.
export const makeJobPublisher = (): IJobPublisher => {
  if (isPubSubTransport()) {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { PubSub } = require('@google-cloud/pubsub');
    const { PubSubPublisher } = require('./PubSubPublisher');
    /* eslint-enable @typescript-eslint/no-require-imports */

    return new PubSubPublisher(
      new PubSub(),
      config.pubsub.whatsappTopic,
      config.pubsub.situatorTopic,
    );
  }

  /* eslint-disable @typescript-eslint/no-require-imports */
  const { BullMqPublisher } = require('./BullMqPublisher');
  const whatsAppQueue = require('../queues/WhatsAppQueue').default;
  const situatorEventsQueue = require('../queues/SituatorEventsQueue').default;
  /* eslint-enable @typescript-eslint/no-require-imports */

  return new BullMqPublisher(whatsAppQueue, situatorEventsQueue);
};

export default makeJobPublisher;
