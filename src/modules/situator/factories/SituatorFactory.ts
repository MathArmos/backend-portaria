import { ISituatorRepository } from "../interfaces/ISituatorRepository";
import SituatorMockRepository from "../repositories/SituatorMockRepository";
import SituatorHttpRepository from "../repositories/SituatorHttpRepository";
import SituatorAuthService from "../services/SituatorAuthService";
import SituatorWebhookController from "../controllers/SituatorWebhookController";
import situatorEventsQueue from "../../../lib/queues/SituatorEventsQueue";

export function makeSituatorRepository(): ISituatorRepository {

  if (process.env.NODE_ENV === 'test' || process.env.SITUATOR_USE_MOCK === 'true') {

    return new SituatorMockRepository();
  }

  const authService = new SituatorAuthService();

  return new SituatorHttpRepository(authService);
}

export function makeSituatorWebhookController(): SituatorWebhookController {

  return new SituatorWebhookController(situatorEventsQueue);
}

export const situatorWebhookController = makeSituatorWebhookController();
