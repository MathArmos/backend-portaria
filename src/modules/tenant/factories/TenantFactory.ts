import { InMemoryTenantRepository } from "../repositories/in-memory/InMemoryTenantRepository";
import TenantService from "../services/TenantService";
import TenantController from "../controllers/TenantController";

const tenantRepository = new InMemoryTenantRepository();
const tenantService = new TenantService(tenantRepository);
const tenantController = new TenantController(tenantService);

export { tenantRepository, tenantController };
