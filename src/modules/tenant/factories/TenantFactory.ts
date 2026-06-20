import { PrismaTenantRepository } from '../repositories/prisma/PrismaTenantRepository';
import { prisma } from '../../../database/prisma';
import TenantService from '../services/TenantService';
import TenantController from '../controllers/TenantController';

const tenantRepository = new PrismaTenantRepository(prisma);
const tenantService = new TenantService(tenantRepository);
const tenantController = new TenantController(tenantService);

export { tenantRepository, tenantController };
