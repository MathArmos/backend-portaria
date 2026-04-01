import { FrequentVisitor, CreateFrequentVisitorDTO, UpdateFrequentVisitorDTO } from '../../models/FrequentVisitor';
import { IFrequentVisitorRepository } from '../IFrequentVisitorRepository';

export class InMemoryFrequentVisitorRepository implements IFrequentVisitorRepository {
    public storage: FrequentVisitor[] = [];

    async create(data: CreateFrequentVisitorDTO): Promise<FrequentVisitor> {
        const visitor: FrequentVisitor = {
            id: crypto.randomUUID(),
            tenantId: data.tenantId,
            residentId: data.residentId,
            name: data.name,
            alias: data.alias ?? null,
            phone: data.phone ?? null,
            document: data.document ?? null,
            active: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        this.storage.push(visitor);

        return visitor;
    }

    async findById(id: string): Promise<FrequentVisitor | null> {
        return this.storage.find((item) => item.id === id) ?? null;
    }

    async findByResidentId(residentId: string): Promise<FrequentVisitor[]> {
        return this.storage.filter((item) => item.residentId === residentId && item.active);
    }

    async findByAlias(residentId: string, alias: string): Promise<FrequentVisitor | null> {
        return (
            this.storage.find(
                (item) => item.residentId === residentId && item.alias === alias && item.active,
            ) ?? null
        );
    }

    async findByName(residentId: string, name: string): Promise<FrequentVisitor | null> {
        return (
            this.storage.find((item) => item.residentId === residentId && item.name === name) ?? null
        );
    }

    async update(id: string, data: UpdateFrequentVisitorDTO): Promise<FrequentVisitor> {
        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = { ...this.storage[index], ...data, updatedAt: new Date() };

        return this.storage[index];
    }

    async upsertByName(_data: CreateFrequentVisitorDTO): Promise<FrequentVisitor> {
        throw new Error('upsertByName must not be called on repository directly. Use FrequentVisitorService.');
    }

    async deactivate(id: string): Promise<FrequentVisitor> {
        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = { ...this.storage[index], active: false, updatedAt: new Date() };

        return this.storage[index];
    }

    async findAll(tenantId: string): Promise<FrequentVisitor[]> {
        return this.storage.filter((item) => item.tenantId === tenantId && item.active);
    }
}
