import { PrismaEscalationRepository } from '../repositories/prisma/PrismaEscalationRepository';
import { prisma } from '../../../database/prisma';
import EscalationService from '../services/EscalationService';
import EscalationController from '../controllers/EscalationController';
import { tenantReferenceValidator } from '../../../shared/validation/TenantReferenceValidatorFactory';
import { sessionService } from '../../session/factories/SessionFactory';
import reviewQueue from '../../../lib/queues/ReviewQueue';
import type { IReviewScheduler } from '../../../shared/contracts/IReviewScheduler';
import { CloudTasksClient } from '@google-cloud/tasks';
import { CloudTasksReviewScheduler } from './CloudTasksReviewScheduler';
import { isPubSubTransport } from '../../../lib/transport';
import { config } from '../../../lib/config';

// GCR-09 — pick the review transport at wiring time. bullmq (default) keeps the
// existing delayed-queue behavior; pubsub schedules a Cloud Task. EscalationService
// only sees the IReviewScheduler port either way.
const reviewSchedulerAdapter: IReviewScheduler = isPubSubTransport()
  ? new CloudTasksReviewScheduler(new CloudTasksClient(), {
      projectId: config.gcpProjectId,
      location: config.cloudTasks.location,
      queue: config.cloudTasks.queue,
      workerPushBaseUrl: config.cloudTasks.workerPushBaseUrl,
      serviceAccountEmail: config.pushOidc.serviceAccount,
      audience: config.pushOidc.audience,
    })
  : {
      async schedule(job, delayMs) {
        // bullmq branch — reviewQueue is non-null here (GCR-19 only nulls it under pubsub).
        await reviewQueue!.add(`review:${job.escalationId}`, job, { delay: delayMs });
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
