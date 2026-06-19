import { prisma } from '../../../database/prisma';
import PrismaVisitorPreregistrationRepository from '../repositories/prisma/PrismaVisitorPreregistrationRepository';
import VisitorPreregistrationService from '../services/VisitorPreregistrationService';

const visitorPreregistrationRepository = new PrismaVisitorPreregistrationRepository(prisma);
const visitorPreregistrationService = new VisitorPreregistrationService(
  visitorPreregistrationRepository,
);

export { visitorPreregistrationService };
