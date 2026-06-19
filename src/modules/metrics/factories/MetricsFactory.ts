import { prisma } from '../../../database/prisma';
import { PrismaSessionRepository } from '../../session/repositories/prisma/PrismaSessionRepository';
import { PrismaActionRepository } from '../../action/repositories/prisma/PrismaActionRepository';
import PrismaOccurrenceRepository from '../../occurrence/repositories/prisma/PrismaOccurrenceRepository';
import { PrismaEscalationRepository } from '../../escalation/repositories/prisma/PrismaEscalationRepository';
import MetricsService from '../services/MetricsService';
import MetricsController from '../controllers/MetricsController';

const sessionRepository = new PrismaSessionRepository(prisma);
const actionRepository = new PrismaActionRepository(prisma);
const occurrenceRepository = new PrismaOccurrenceRepository(prisma);
const escalationRepository = new PrismaEscalationRepository(prisma);

const metricsService = new MetricsService(
  sessionRepository,
  actionRepository,
  occurrenceRepository,
  escalationRepository,
);
const metricsController = new MetricsController(metricsService);

export { metricsController };
