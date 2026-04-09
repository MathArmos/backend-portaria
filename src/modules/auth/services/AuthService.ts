import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { ITenantRepository } from '../../tenant/repositories/ITenantRepository';
import { LoginDTO, AuthTokenDTO } from '../models/Auth';

class AuthService {

    constructor(private tenantRepository: ITenantRepository) { }

    async login(data: LoginDTO): Promise<AuthTokenDTO> {

        const tenant = await this.tenantRepository.findByEmail(data.email);

        if (!tenant || !tenant.active) {
            throw new Error('Invalid credentials');
        }

        const valid = await bcrypt.compare(data.password, tenant.passwordHash);

        if (!valid) {
            throw new Error('Invalid credentials');
        }

        const secret = process.env.JWT_SECRET!;
        const token = jwt.sign({ tenantId: tenant.id, slug: tenant.slug }, secret, { expiresIn: '7d' });

        return { token };
    }
}

export default AuthService;
