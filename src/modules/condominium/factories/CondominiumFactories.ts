import { PrismaCondominiumRepository } from '../repositories/prisma/PrismaCondominiumRepository';
import { PrismaCondominiumRulesRepository } from '../repositories/prisma/PrismaCondominiumRulesRepository';
import { prisma } from '../../../database/prisma';
import CondominiumService from '../services/CondomiumService';
import CondominiumRulesService from '../services/CondominiumRulesService';
import CondominiumController from '../controllers/CondominiumController';
import CondominiumRulesController from '../controllers/CondominiumRulesController';

const condominiumRepository = new PrismaCondominiumRepository(prisma);
const condominiumService = new CondominiumService(condominiumRepository);
const condominiumController = new CondominiumController(condominiumService);

const condominiumRulesRepository = new PrismaCondominiumRulesRepository(prisma);
const condominiumRulesService = new CondominiumRulesService(
  condominiumRulesRepository,
  condominiumRepository,
);
const condominiumRulesController = new CondominiumRulesController(condominiumRulesService);

export {
  condominiumController,
  condominiumRulesController,
  condominiumService,
  condominiumRulesService,
  condominiumRulesRepository,
  condominiumRepository,
};
