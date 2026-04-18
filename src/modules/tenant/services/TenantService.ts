import bcrypt from 'bcrypt';
import { Tenant, TenantPublicDTO, CreateTenantDTO, UpdateTenantDTO } from "../models/Tenant"
import { ITenantRepository } from "../repositories/ITenantRepository";

export type CreateTenantInput = Omit<CreateTenantDTO, 'passwordHash'> & { password: string };

class TenantService {

    constructor(private repository: ITenantRepository) {

    }

    async create(data: CreateTenantInput): Promise<TenantPublicDTO> {

        await this.validateCreate(data);

        const passwordHash = await bcrypt.hash(data.password, parseInt(process.env.BCRYPT_ROUNDS ?? '12', 10));

        const { password, ...rest } = data;

        const tenant = await this.repository.create({ ...rest, passwordHash });

        const { passwordHash: _, ...safeData } = tenant;

        return safeData;
    }

    private async validateCreate(data: CreateTenantInput) {
        const [existingDocument, existingEmail] = await Promise.all([
            this.repository.findByDocument(data.document),
            this.repository.findByEmail(data.email),
        ]);

        if (existingDocument) throw new Error('Document already exists.');
        if (existingEmail) throw new Error('Email already exists.');
    }

    async findById(id: string): Promise<TenantPublicDTO> {

        const tenant = await this.repository.findById(id);

        if (!tenant) {
            throw new Error('Tenant not found');
        }

        const { passwordHash, ...safeData } = tenant;

        return safeData;
    }

    async update(id: string, data: UpdateTenantDTO): Promise<TenantPublicDTO> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error('Tenant not found');
        }

        if (data.email && data.email !== existing.email) {

            const emailInUse = await this.repository.findByEmail(data.email);

            if (emailInUse) {
                throw new Error('Email in use.');
            }
        }

        const tenant = await this.repository.update(id, data);

        const { passwordHash, ...safeData } = tenant;

        return safeData;
    }

    async delete(id: string): Promise<void> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error('Tenant not found');
        }

        return this.repository.delete(id);
    }
}

export default TenantService;
