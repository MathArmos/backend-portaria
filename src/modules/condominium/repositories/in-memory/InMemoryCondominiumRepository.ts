import { Condominium, CreateCondominiumDTO, UpdateCondominiumDTO } from "../../models/Condominium";
import { ICondominiumRepository } from "../ICondominium";


class InMemoryCondominiumRepository implements ICondominiumRepository {
    public storage: Condominium[] = [];

    async create(data: CreateCondominiumDTO): Promise<Condominium> {

        const condominium: Condominium = {
            id: crypto.randomUUID(),
            ...data,
            address: data.address ?? null,
            situatorAccountId: null,
            personalityJson: null,
            active: data.active ?? true,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        this.storage.push(condominium);

        return condominium;
    }

    async update(id: string, data: UpdateCondominiumDTO): Promise<Condominium> {
        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = { ...this.storage[index], ...data, updatedAt: new Date() };

        return this.storage[index];
    }

    async delete(id: string): Promise<void> {
        this.storage = this.storage.filter((item) => item.id !== id);
    }

    async findById(id: string, tenantId: string): Promise<Condominium | null> {
        return this.storage.find((item) => item.id === id && item.tenantId === tenantId) || null;
    }

    async findByTenantId(tenantId: string): Promise<Condominium[]> {
        return this.storage.filter((item) => item.tenantId === tenantId);
    }

    async findByName(tenantId: string, name: string): Promise<Condominium | null> {
        return this.storage.find((item) => item.tenantId === tenantId && item.name === name) || null;
    }

    async findAll(tenantId: string): Promise<Condominium[]> {
        return this.storage.filter((item) => item.tenantId === tenantId);
    }
}

export default InMemoryCondominiumRepository;