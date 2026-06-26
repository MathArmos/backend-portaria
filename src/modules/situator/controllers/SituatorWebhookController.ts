import { timingSafeEqual } from 'crypto';
import { Request, Response } from 'express';
import { situatorWebhookSchema } from './schemas/SituatorWebhookSchema';
import { SituatorWebhookPayload } from '../models/SituatorDTOs';
import { IJobPublisher } from '../../../lib/transport/IJobPublisher';
import { config } from '../../../lib/config';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';

class SituatorWebhookController {
  constructor(private publisher: IJobPublisher) {}

  receiveEvents = async (req: Request, res: Response): Promise<Response> => {
    try {
      const data = (await situatorWebhookSchema.validate(req.body, {
        abortEarly: false,
        stripUnknown: false,
      })) as SituatorWebhookPayload;

      const expected = Buffer.from(config.situatorWebhookToken);
      const received = Buffer.from(data.token);
      const tokenValid = expected.length === received.length && timingSafeEqual(expected, received);

      if (!tokenValid) {
        return res.status(401).json({ error: 'Invalid webhook token' });
      }

      await this.publisher.publishSituator({ events: data.events });

      return res.status(200).json({ received: true });
    } catch (err: unknown) {
      ErrorHandler.handle(err, res);

      return res;
    }
  };
}

export default SituatorWebhookController;
