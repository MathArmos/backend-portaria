// GCR-19 — signals that a per-phone message could not acquire the lock and must
// be redelivered. Under bullmq the requeue happens via the delayed BullMQ job;
// under pubsub there is no queue to re-add to, so processMessage throws this and
// the push route maps it to a soft retry (429 → Pub/Sub/Cloud Tasks redelivers).
export class LockContentionError extends Error {
  constructor(wamid: string) {
    super(`[ConversationService] lock contention — redeliver ${wamid}`);
    this.name = 'LockContentionError';
  }
}
