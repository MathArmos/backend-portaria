import { messageRepository } from '../../modules/message/factories/MessageFactory';
import { recordPurgeSuccess } from './MessageRetentionHeartbeat';
import { runStatePurge } from './StateCleanupTask';
import logger from '../logger';

// GCR-10 / T15 — single LGPD retention purge unit shared by both transports:
// the BullMQ repeat worker (QUEUE_TRANSPORT=bullmq) and the /push/retention route
// driven by Cloud Scheduler (QUEUE_TRANSPORT=pubsub). Deletes messages past
// LGPD_RETENTION_DAYS_MESSAGES (enforced in messageRepository.deleteExpired) and
// writes the success heartbeat, so the purge + heartbeat run identically no
// matter which transport invokes it.
export async function runRetentionPurge(): Promise<number> {
  const count = await messageRepository.deleteExpired();

  await recordPurgeSuccess(count);

  logger.info({ deletedCount: count }, '[MessageRetention] Purged expired messages');

  // GCR-17 / T24 — piggyback the ephemeral-state TTL sweep on the same cycle. It is
  // best-effort (fail-open per store) and runs AFTER the LGPD message purge +
  // heartbeat so it can never delay or mask the message-retention guarantee.
  await runStatePurge();

  return count;
}

export default runRetentionPurge;
