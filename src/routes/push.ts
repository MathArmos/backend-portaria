import { Router, Request, Response, RequestHandler, json } from 'express';
import logger from '../lib/logger';
import { oidcPushAuth } from '../middlewares/oidcPushAuth';
import { LockContentionError } from '../lib/errors/LockContentionError';
import type { WhatsAppJobData } from '../lib/queues/WhatsAppQueue';
import type { SituatorEventsJobData } from '../lib/queues/SituatorEventsQueue';
import type { ReviewJobData } from '../lib/queues/ReviewQueue';

// GCR-07 / GCR-12 / GCR-13 — worker push routes. When QUEUE_TRANSPORT=pubsub the
// worker exposes these instead of running BullMQ workers; each route runs the SAME
// service method the BullMQ worker did, so handlers are transport-agnostic.
//
// Status semantics (Pub/Sub/Cloud Tasks treat non-2xx as nack → retry, then DLQ):
//   204 = acked (success) · 400 = permanent (bad envelope, retry won't help)
//   500 = transient (handler error) → redelivered; final failure → dead-letter,
//         where escalateFailedJob is wired (see worker-push.md / T16).
export interface PushHandlers {
  processWhatsApp(job: WhatsAppJobData): Promise<void>;
  processSituator(job: SituatorEventsJobData): Promise<void>;
  dispatchReview(job: ReviewJobData): Promise<void>;
  purgeRetention(): Promise<void>;
}

interface PubSubPushEnvelope {
  message?: { data?: string; messageId?: string };
  subscription?: string;
}

// Pub/Sub push delivers the job-data JSON base64-encoded in `message.data`.
// Cloud Tasks / Cloud Scheduler post the body directly (no envelope).
export const decodePubSubEnvelope = <T>(body: unknown): T => {
  const envelope = body as PubSubPushEnvelope;

  if (!envelope || !envelope.message || typeof envelope.message.data !== 'string') {
    throw new Error('Invalid Pub/Sub push envelope: missing message.data');
  }

  const decoded = Buffer.from(envelope.message.data, 'base64').toString('utf8');

  return JSON.parse(decoded) as T;
};

export const createPushRouter = (
  handlers: PushHandlers,
  auth: RequestHandler = oidcPushAuth,
): Router => {
  const router = Router();

  router.use(json());

  router.post('/push/whatsapp', auth, async (req: Request, res: Response) => {
    let job: WhatsAppJobData;

    try {
      job = decodePubSubEnvelope<WhatsAppJobData>(req.body);
    } catch (err) {
      logger.warn({ err: (err as Error).message }, '[Push] /push/whatsapp invalid envelope');
      res.status(400).json({ error: 'invalid envelope' });
      return;
    }

    try {
      await handlers.processWhatsApp(job);
      res.status(204).send();
    } catch (err) {
      // GCR-19 — lock contention is an expected, transient condition (concurrent
      // messages from the same phone). Map it to a soft retry (429 → redelivered)
      // with a warn, not the error-level 500 reserved for real handler failures.
      if (err instanceof LockContentionError) {
        logger.warn({ wamid: job.wamid }, '[Push] /push/whatsapp lock contention — redeliver');
        res.status(429).json({ error: 'lock contention, retry' });
        return;
      }

      logger.error(
        { err: (err as Error).message, wamid: job.wamid },
        '[Push] /push/whatsapp failed',
      );
      res.status(500).json({ error: 'processing failed' });
    }
  });

  router.post('/push/situator', auth, async (req: Request, res: Response) => {
    let job: SituatorEventsJobData;

    try {
      job = decodePubSubEnvelope<SituatorEventsJobData>(req.body);
    } catch (err) {
      logger.warn({ err: (err as Error).message }, '[Push] /push/situator invalid envelope');
      res.status(400).json({ error: 'invalid envelope' });
      return;
    }

    try {
      await handlers.processSituator(job);
      res.status(204).send();
    } catch (err) {
      logger.error({ err: (err as Error).message }, '[Push] /push/situator failed');
      res.status(500).json({ error: 'processing failed' });
    }
  });

  router.post('/push/review', auth, async (req: Request, res: Response) => {
    try {
      await handlers.dispatchReview(req.body as ReviewJobData);
      res.status(204).send();
    } catch (err) {
      logger.error({ err: (err as Error).message }, '[Push] /push/review failed');
      res.status(500).json({ error: 'processing failed' });
    }
  });

  router.post('/push/retention', auth, async (_req: Request, res: Response) => {
    try {
      await handlers.purgeRetention();
      res.status(204).send();
    } catch (err) {
      logger.error(
        { err: (err as Error).message, alert: 'LGPD_RETENTION_PURGE_FAILED' },
        '[Push] /push/retention failed',
      );
      res.status(500).json({ error: 'processing failed' });
    }
  });

  return router;
};

export default createPushRouter;
