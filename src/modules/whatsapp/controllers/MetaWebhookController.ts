import crypto from 'crypto';
import { Request, Response } from 'express';
import MetaWebhookService from '../services/MetaWebhookService';
import { MetaWebhookPayload } from '../models/MetaDTOs';
import { metaWebhookSchema } from './schemas/MetaWebhookSchema';
import logger from '../../../lib/logger';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';

class MetaWebhookController {
  constructor(private service: MetaWebhookService) {}

  verify = (req: Request, res: Response): Response => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && typeof token === 'string') {
      const expected = process.env.META_WEBHOOK_VERIFY_TOKEN ?? '';

      // GR-7.2: an empty configured token must never validate. Without this an
      // empty `?hub.verify_token=` satisfies timingSafeEqual of two zero-length
      // buffers and would echo the challenge.
      if (expected.length === 0) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const tokenBuf = Buffer.from(token);
      const expectedBuf = Buffer.from(expected);
      const match =
        tokenBuf.length === expectedBuf.length && crypto.timingSafeEqual(tokenBuf, expectedBuf);

      if (match) {
        return res.status(200).type('text/plain').send(challenge);
      }
    }

    return res.status(403).json({ error: 'Forbidden' });
  };

  receiveMessages = async (req: Request, res: Response): Promise<Response> => {
    try {
      const rawBody: Buffer | undefined = (req as any).rawBody;
      const signature = req.headers['x-hub-signature-256'] as string | undefined;

      if (!rawBody || !signature) {
        logger.warn(
          { event: 'hmac_failure', reason: 'missing_signature', ip: req.ip },
          'HMAC auth failure',
        );
        return res.status(401).json({ error: 'Missing signature' });
      }

      if (!this.service.validateSignature(rawBody, signature)) {
        logger.warn(
          { event: 'hmac_failure', reason: 'invalid_signature', ip: req.ip },
          'HMAC auth failure',
        );
        return res.status(401).json({ error: 'Invalid signature' });
      }

      let payload: MetaWebhookPayload;

      try {
        payload = (await metaWebhookSchema.validate(req.body, {
          abortEarly: false,
          stripUnknown: true,
        })) as MetaWebhookPayload;
      } catch {
        return res.status(400).json({ error: 'Invalid payload' });
      }

      // Respond 200 only after the message is durably enqueued. If enqueue
      // (or dedup/rate-limit accounting) throws, fall through to the catch and
      // respond non-2xx so Meta redelivers. The rate-limit notification send is
      // fire-and-forget inside handleIncoming, so it never blocks this 200.
      await this.service.handleIncoming(payload);

      return res.status(200).json({ received: true });
    } catch (err: unknown) {
      ErrorHandler.handle(err, res);
      return res;
    }
  };
}

export default MetaWebhookController;
