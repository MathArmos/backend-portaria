import { PrismaSessionRepository } from '../repositories/prisma/PrismaSessionRepository';
import { prisma } from '../../../database/prisma';
import SessionService from '../services/SessionService';
import SessionController from '../controllers/SessionController';

const sessionRepository = new PrismaSessionRepository(prisma);
const sessionService = new SessionService(sessionRepository);
const sessionController = new SessionController(sessionService);

export { sessionService, sessionController, sessionRepository };
