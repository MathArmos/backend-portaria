import { PrismaEscalationRepository } from '../repositories/prisma/PrismaEscalationRepository';
import { prisma } from '../../../database/prisma';
import EscalationService from "../services/EscalationService";
import EscalationController from "../controllers/EscalationController";

const escalationRepository = new PrismaEscalationRepository(prisma);
const escalationService = new EscalationService(escalationRepository);
const escalationController = new EscalationController(escalationService);

export { escalationController, escalationService };
