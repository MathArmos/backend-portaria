import crypto from 'crypto';
import { Request, Response } from 'express';
import MetaWebhookService from '../services/MetaWebhookService';
import { MetaWebhookPayload } from '../models/MetaDTOs';
import { metaWebhookSchema } from './schemas/MetaWebhookSchema';

class MetaWebhookController {

  constructor(private service: MetaWebhookService) {}

  verify = (req: Request, res: Response): Response => {

    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && typeof token === 'string') {
      const expected = process.env.META_WEBHOOK_VERIFY_TOKEN ?? '';
      const tokenBuf = Buffer.from(token);
      const expectedBuf = Buffer.from(expected);
      const match =
        tokenBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(tokenBuf, expectedBuf);

      if (match) {
        return res.status(200).type('text/plain').send(challenge);
      }
    }

    return res.status(403).json({ error: 'Forbidden' });
  }

  receiveMessages = async (req: Request, res: Response): Promise<Response> => {
    try {

      const rawBody: Buffer | undefined = (req as any).rawBody;
      const signature = req.headers['x-hub-signature-256'] as string | undefined;

      if (!rawBody || !signature) {
        return res.status(401).json({ error: 'Missing signature' });
      }

      if (!this.service.validateSignature(rawBody, signature)) {
        return res.status(401).json({ error: 'Invalid signature' });
      }

      let payload: MetaWebhookPayload;

      try {
        payload = await metaWebhookSchema.validate(req.body, { abortEarly: false, stripUnknown: true }) as MetaWebhookPayload;
      } catch {
        return res.status(400).json({ error: 'Invalid payload' });
      }

      res.status(200).json({ received: true });

      this.service.handleIncoming(payload).catch((err: unknown) => {
        console.error('[MetaWebhook] handleIncoming failed', err);
      });

      return res;

    } catch (err: any) {

      return res.status(500).json({ error: err.message });
    }
  }
}

export default MetaWebhookController;
