import { PrismaEscalationRepository } from '../repositories/prisma/PrismaEscalationRepository';
import { prisma } from '../../../database/prisma';
import EscalationService from "../services/EscalationService";
import EscalationController from "../controllers/EscalationController";
import { tenantReferenceValidator } from '../../../shared/validation/TenantReferenceValidatorFactory';

const escalationRepository = new PrismaEscalationRepository(prisma);
const escalationService = new EscalationService(escalationRepository, tenantReferenceValidator);
const escalationController = new EscalationController(escalationService);

export { escalationController, escalationService };
