import { tenantRepository } from '../../tenant/factories/TenantFactory';
import { operatorRepository } from '../../operator/factories/OperatorFactory';
import AuthService from '../services/AuthService';
import AuthController from '../controllers/AuthController';

const authService = new AuthService(tenantRepository, operatorRepository);
const authController = new AuthController(authService);

export { authController };
