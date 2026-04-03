import { FrequentVisitor, CreateFrequentVisitorDTO, UpdateFrequentVisitorDTO } from '../models/FrequentVisitor';
import { IFrequentVisitorRepository } from '../repositories/IFrequentVisitorRepository';

class FrequentVisitorService {
    constructor(private repository: IFrequentVisitorRepository) {}

    async create(data: CreateFrequentVisitorDTO): Promise<FrequentVisitor> {
        return this.repository.create({
            ...data,
            alias: data.alias ? data.alias.toLowerCase() : undefined,
        });
    }

    async findById(id: string, tenantId: string): Promise<FrequentVisitor> {
        const visitor = await this.repository.findById(id, tenantId);

        if (!visitor) {
            throw new Error('Frequent visitor not found.');
        }

        return visitor;
    }

    async findByResidentId(residentId: string, tenantId: string): Promise<FrequentVisitor[]> {
        return this.repository.findByResidentId(residentId, tenantId);
    }

    async findByAlias(residentId: string, alias: string): Promise<FrequentVisitor | null> {
        return this.repository.findByAlias(residentId, alias);
    }

    async upsertByName(data: CreateFrequentVisitorDTO): Promise<FrequentVisitor> {
        const normalizedData = {
            ...data,
            alias: data.alias ? data.alias.toLowerCase() : undefined,
        };

        const existing = await this.repository.findByName(data.residentId, data.name);

        if (!existing) {
            return this.repository.create(normalizedData);
        }

        return this.repository.update(existing.id, {
            alias: normalizedData.alias,
            phone: normalizedData.phone,
            document: normalizedData.document,
        });
    }

    async update(id: string, tenantId: string, data: UpdateFrequentVisitorDTO): Promise<FrequentVisitor> {
        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Frequent visitor not found.');
        }

        return this.repository.update(id, {
            ...data,
            alias: data.alias !== undefined ? (data.alias ? data.alias.toLowerCase() : null) : undefined,
        });
    }

    async deactivate(id: string, tenantId: string): Promise<FrequentVisitor> {
        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Frequent visitor not found.');
        }

        return this.repository.deactivate(id);
    }

    async findAll(tenantId: string): Promise<FrequentVisitor[]> {
        return this.repository.findAll(tenantId);
    }
}

export default FrequentVisitorService;
