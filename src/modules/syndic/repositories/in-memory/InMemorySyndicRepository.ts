import { Syndic, CreateSyndicRepositoryDTO, UpdateSyndicDTO } from '../../models/Syndic';
import { ISyndicRepository } from '../ISyndicRepository';

class InMemorySyndicRepository implements ISyndicRepository {
    public storage: Syndic[] = [];

    async create(data: CreateSyndicRepositoryDTO): Promise<Syndic> {

        const syndic: Syndic = {
            id: crypto.randomUUID(),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        this.storage.push(syndic);

        return syndic;
    }

    async findById(id: string, tenantId: string): Promise<Syndic | null> {

        return this.storage.find((item) => item.id === id && item.tenantId === tenantId) ?? null;
    }

    async findByPhone(phoneNumber: string, tenantId: string): Promise<Syndic[]> {

        return this.storage.filter((item) => item.phoneNumber === phoneNumber && item.tenantId === tenantId);
    }

    async findAll(tenantId: string): Promise<Syndic[]> {

        return this.storage.filter((item) => item.tenantId === tenantId);
    }

    async update(id: string, data: UpdateSyndicDTO): Promise<Syndic> {

        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = { ...this.storage[index], ...data, updatedAt: new Date() };

        return this.storage[index];
    }

    async delete(id: string): Promise<void> {

        this.storage = this.storage.filter((item) => item.id !== id);
    }
}

export default InMemorySyndicRepository;
