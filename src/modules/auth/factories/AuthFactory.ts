import { tenantRepository } from '../../tenant/factories/TenantFactory';
import AuthService from '../services/AuthService';
import AuthController from '../controllers/AuthController';

const authService = new AuthService(tenantRepository);
const authController = new AuthController(authService);

export { authController };
