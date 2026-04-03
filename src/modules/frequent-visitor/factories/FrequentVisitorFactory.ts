import { prisma } from '../../../database/prisma';
import { PrismaFrequentVisitorRepository } from '../repositories/prisma/PrismaFrequentVisitorRepository';
import FrequentVisitorService from '../services/FrequentVisitorService';

const frequentVisitorRepository = new PrismaFrequentVisitorRepository(prisma);
const frequentVisitorService = new FrequentVisitorService(frequentVisitorRepository);

export { frequentVisitorService };
