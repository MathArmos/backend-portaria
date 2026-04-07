import { ISituatorRepository } from "../interfaces/ISituatorRepository";
import SituatorMockRepository from "../repositories/SituatorMockRepository";
import SituatorHttpRepository from "../repositories/SituatorHttpRepository";
import SituatorAuthService from "../services/SituatorAuthService";
import SituatorService from "../services/SituatorService";
import { condominiumRulesRepository } from "../../condominium/factories/CondominiumFactories";
import SituatorWebhookController from "../controllers/SituatorWebhookController";
import situatorEventsQueue from "../../../lib/queues/SituatorEventsQueue";

export function makeSituatorRepository(): ISituatorRepository {

  if (process.env.SITUATOR_BASE_URL) {

    const authService = new SituatorAuthService();

    return new SituatorHttpRepository(authService);
  }

  return new SituatorMockRepository();
}

export function makeSituatorService(): SituatorService {

  return new SituatorService(condominiumRulesRepository);
}

export function makeSituatorWebhookController(): SituatorWebhookController {

  return new SituatorWebhookController(situatorEventsQueue);
}

export const situatorWebhookController = makeSituatorWebhookController();
