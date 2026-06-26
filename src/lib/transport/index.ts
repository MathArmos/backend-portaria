import { config, QueueTransport } from '../config';

export type { QueueTransport };

// Single source of truth for the active queue transport (GCR-08). Wiring code
// (publishers, worker entrypoint, schedulers) reads this instead of process.env
// so the bullmq↔pubsub switch is decided in exactly one place at boot.
export const getQueueTransport = (): QueueTransport => config.queueTransport;

export const isPubSubTransport = (): boolean => config.queueTransport === 'pubsub';

export const isBullMqTransport = (): boolean => config.queueTransport === 'bullmq';
