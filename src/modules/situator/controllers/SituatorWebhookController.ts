import { timingSafeEqual } from 'crypto';
import { Request, Response } from 'express';
import { Queue } from 'bullmq';
import { situatorWebhookSchema } from './schemas/SituatorWebhookSchema';
import { SituatorWebhookPayload } from '../models/SituatorDTOs';
import { SituatorEventsJobData } from '../../../lib/queues/SituatorEventsQueue';
import { config } from '../../../lib/config';

class SituatorWebhookController {

  constructor(private queue: Queue<SituatorEventsJobData>) {}

  receiveEvents = async (req: Request, res: Response): Promise<Response> => {
    try {

      const data = await situatorWebhookSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as SituatorWebhookPayload;

      const expected = Buffer.from(config.situatorWebhookToken);
      const received = Buffer.from(data.token);
      const tokenValid = expected.length === received.length && timingSafeEqual(expected, received);

      if (!tokenValid) {
        return res.status(401).json({ error: 'Invalid webhook token' });
      }

      await this.queue.add('process-events', { events: data.events });

      return res.status(200).json({ received: true });

    } catch (err: any) {

      if (err.name === 'ValidationError') {
        return res.status(400).json({ error: err.message });
      }

      return res.status(500).json({ error: err.message });
    }
  }
}

export default SituatorWebhookController;
