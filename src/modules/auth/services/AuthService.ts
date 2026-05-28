import jwt from 'jsonwebtoken';
import { ITenantRepository } from '../../tenant/repositories/ITenantRepository';
import { IOperatorRepository } from '../../operator/repositories/IOperatorRepository';
import { LoginDTO, OperatorLoginDTO, AuthTokenDTO } from '../models/Auth';
import { verifyPassword } from '../../../lib/password';

class AuthService {

    constructor(
        private tenantRepository: ITenantRepository,
        private operatorRepository: IOperatorRepository
    ) { }

    async login(data: LoginDTO): Promise<AuthTokenDTO> {

        const tenant = await this.tenantRepository.findByEmail(data.email);

        if (!tenant || !tenant.active) {
            throw new Error('Invalid credentials');
        }

        const valid = await verifyPassword(data.password, tenant.passwordHash);

        if (!valid) {
            throw new Error('Invalid credentials');
        }

        const secret = process.env.JWT_SECRET!;
        // TM-OP-04/07: tokenVersion claim enables token invalidation on deactivation/role change.
        // TM-008 housekeeping: slug removed from payload (not consumed by any client).
        const token = jwt.sign({ tenantId: tenant.id, role: 'tenant', tokenVersion: tenant.tokenVersion ?? 0 }, secret, { expiresIn: '7d' });

        return { token };
    }

    async loginOperator(data: OperatorLoginDTO): Promise<AuthTokenDTO> {

        const operator = await this.operatorRepository.findByEmail(data.email, data.tenantId);

        if (!operator || !operator.active) {
            throw new Error('Invalid credentials');
        }

        const valid = await verifyPassword(data.password, operator.passwordHash);

        if (!valid) {
            throw new Error('Invalid credentials');
        }

        const secret = process.env.JWT_SECRET!;
        const token = jwt.sign({ tenantId: operator.tenantId, operatorId: operator.id, role: operator.role.toLowerCase(), tokenVersion: operator.tokenVersion ?? 0 }, secret, { expiresIn: '7d' });

        return { token };
    }
}

export default AuthService;
