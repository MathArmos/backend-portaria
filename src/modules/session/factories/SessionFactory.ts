import { PrismaSessionRepository } from '../repositories/prisma/PrismaSessionRepository';
import { prisma } from '../../../database/prisma';
import SessionService from '../services/SessionService';

const sessionRepository = new PrismaSessionRepository(prisma);
const sessionService = new SessionService(sessionRepository);

export { sessionService };
