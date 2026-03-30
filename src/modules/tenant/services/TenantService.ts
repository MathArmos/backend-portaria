import { Tenant, CreateTenantDTO, UpdateTenantDTO } from "../models/Tenant"
import { ITenantRepository } from "../repositories/ITenantRepository";

class TenantService {

    constructor(private repository: ITenantRepository) {

    }

    async create(data: CreateTenantDTO): Promise<Tenant> {
        await this.validateCreate(data);
        return this.repository.create({ ...data });
    }

    private async validateCreate(data: CreateTenantDTO) {
        const [existingDocument, existingEmail] = await Promise.all([
            this.repository.findByDocument(data.document),
            this.repository.findByEmail(data.email),
        ]);

        if (existingDocument) throw new Error('Document already exists.');
        if (existingEmail) throw new Error('Email already exists.');
    }

    async findById(id: string): Promise<Tenant> {

        const tenant = await this.repository.findById(id);

        if (!tenant) {
            throw new Error('Tenant not found');
        }

        return tenant;
    }

    async update(id: string, data: UpdateTenantDTO): Promise<Tenant> {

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

        return this.repository.update(id, data);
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
