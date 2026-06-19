import { PrismaOperatorRepository } from '../repositories/prisma/PrismaOperatorRepository';
import { prisma } from '../../../database/prisma';
import OperatorService from '../services/OperatorService';
import OperatorController from '../controllers/OperatorController';

const operatorRepository = new PrismaOperatorRepository(prisma);
const operatorService = new OperatorService(operatorRepository);
const operatorController = new OperatorController(operatorService);

export { operatorController, operatorRepository };
