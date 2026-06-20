import { PrismaEscalationRepository } from '../repositories/prisma/PrismaEscalationRepository';
import { prisma } from '../../../database/prisma';
import EscalationService from '../services/EscalationService';
import EscalationController from '../controllers/EscalationController';
import { tenantReferenceValidator } from '../../../shared/validation/TenantReferenceValidatorFactory';
import { sessionService } from '../../session/factories/SessionFactory';
import reviewQueue from '../../../lib/queues/ReviewQueue';
import type { IReviewScheduler } from '../../../shared/contracts/IReviewScheduler';

const reviewSchedulerAdapter: IReviewScheduler = {
  async schedule(job, delayMs) {
    await reviewQueue.add(`review:${job.escalationId}`, job, { delay: delayMs });
  },
};

const escalationRepository = new PrismaEscalationRepository(prisma);
const escalationService = new EscalationService(
  escalationRepository,
  tenantReferenceValidator,
  sessionService,
  reviewSchedulerAdapter,
);
const escalationController = new EscalationController(escalationService);

export { escalationController, escalationService };
