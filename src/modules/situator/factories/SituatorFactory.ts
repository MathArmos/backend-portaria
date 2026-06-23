import { ISituatorRepository } from '../interfaces/ISituatorRepository';
import SituatorMockRepository from '../repositories/SituatorMockRepository';
import SituatorHttpRepository from '../repositories/SituatorHttpRepository';
import SituatorAuthService from '../services/SituatorAuthService';
import SituatorWebhookController from '../controllers/SituatorWebhookController';
import { makeJobPublisher } from '../../../lib/transport/JobPublisherFactory';

export function makeSituatorRepository(): ISituatorRepository {
  // TM-005 hardening (Stream H2, 2026-05-26): SITUATOR_USE_MOCK must never win in production.
  if (process.env.NODE_ENV === 'production' && process.env.SITUATOR_USE_MOCK === 'true') {
    throw new Error('SITUATOR_USE_MOCK=true is not allowed when NODE_ENV=production');
  }

  if (process.env.NODE_ENV === 'test' || process.env.SITUATOR_USE_MOCK === 'true') {
    return new SituatorMockRepository();
  }

  const authService = new SituatorAuthService();

  return new SituatorHttpRepository(authService);
}

export function makeSituatorWebhookController(): SituatorWebhookController {
  return new SituatorWebhookController(makeJobPublisher());
}

export const situatorWebhookController = makeSituatorWebhookController();
