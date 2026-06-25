import { prisma } from '../../database/prisma';
import { PrismaMarkerStore } from '../markers/PrismaMarkerStore';
import { PrismaRateLimitStore } from '../ratelimit/PrismaRateLimitStore';
import { PrismaConversationStateStore } from '../conversation-state/PrismaConversationStateStore';
import logger from '../logger';

// GCR-17 / T24 — single best-effort TTL sweep of the Postgres-backed ephemeral
// state that replaced Memorystore (Marker / RateLimitHit / ConversationState).
// It runs from the shared retention path (runRetentionPurge), so both transports
// invoke it: the BullMQ repeat worker (QUEUE_TRANSPORT=bullmq) and the
// /push/retention route driven by Cloud Scheduler (QUEUE_TRANSPORT=pubsub).
//
// The sweep is a cross-tenant maintenance operation (like
// messageRepository.deleteExpired) — it deletes any row whose `expiresAt` is in
// the past, regardless of tenant; rows with a null `expiresAt` never expire and
// are kept. Each store's purgeExpired is fail-open, so a DB hiccup degrades to a
// 0 count rather than wedging the retention cycle.
const markerStore = new PrismaMarkerStore(prisma);
const rateLimitStore = new PrismaRateLimitStore(prisma);
const conversationStateStore = new PrismaConversationStateStore(prisma);

export interface StatePurgeResult {
  markers: number;
  rateLimitHits: number;
  conversationStates: number;
  total: number;
}

export async function runStatePurge(now: Date = new Date()): Promise<StatePurgeResult> {
  const [markers, rateLimitHits, conversationStates] = await Promise.all([
    markerStore.purgeExpired(now),
    rateLimitStore.purgeExpired(now),
    conversationStateStore.purgeExpired(now),
  ]);

  const total = markers + rateLimitHits + conversationStates;

  logger.info(
    { markers, rateLimitHits, conversationStates, total },
    '[StateCleanup] Purged expired ephemeral state rows',
  );

  return { markers, rateLimitHits, conversationStates, total };
}

export default runStatePurge;
