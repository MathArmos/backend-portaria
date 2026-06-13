import { Tenant, CreateTenantDTO, UpdateTenantDTO } from '../../models/Tenant';
import { ITenantRepository } from '../ITenantRepository';

export class InMemoryTenantRepository implements ITenantRepository {
    public storage: Tenant[] = [];

    async create(data: CreateTenantDTO): Promise<Tenant> {

        const tenant: Tenant = {
            id: crypto.randomUUID(),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        this.storage.push(tenant);

        return tenant;
    }

    async update(id: string, data: UpdateTenantDTO): Promise<Tenant> {

        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = { ...this.storage[index], ...data, updatedAt: new Date() };

        return this.storage[index];
    }

    async delete(id: string): Promise<void> {

        this.storage = this.storage.filter((item) => item.id !== id);
    }

    async findById(id: string): Promise<Tenant | null> {

        return this.storage.find((item) => item.id === id) ?? null;
    }

    async findByDocument(document: string): Promise<Tenant | null> {

        return this.storage.find((item) => item.document === document) ?? null;
    }

    async findByEmail(email: string): Promise<Tenant | null> {

        return this.storage.find((item) => item.email === email) ?? null;
    }

    async findBySlug(slug: string): Promise<Tenant | null> {

        return this.storage.find((item) => item.slug === slug) ?? null;
    }

    async findAll(): Promise<Tenant[]> {

        return this.storage;
    }

    async updatePasswordAndBumpToken(id: string, passwordHash: string): Promise<void> {

        const index = this.storage.findIndex((item) => item.id === id);

        if (index === -1) return;

        const current = this.storage[index];
        this.storage[index] = {
            ...current,
            passwordHash,
            tokenVersion: (current.tokenVersion ?? 0) + 1,
            updatedAt: new Date(),
        };
    }
}
