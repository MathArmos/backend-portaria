import { FrequentVisitor, CreateFrequentVisitorDTO, UpdateFrequentVisitorDTO } from '../models/FrequentVisitor';

export interface IFrequentVisitorRepository {
    create(data: CreateFrequentVisitorDTO): Promise<FrequentVisitor>;
    findById(id: string): Promise<FrequentVisitor | null>;
    findByResidentId(residentId: string): Promise<FrequentVisitor[]>;
    findByAlias(residentId: string, alias: string): Promise<FrequentVisitor | null>;
    findByName(residentId: string, name: string): Promise<FrequentVisitor | null>;
    update(id: string, data: UpdateFrequentVisitorDTO): Promise<FrequentVisitor>;
    upsertByName(data: CreateFrequentVisitorDTO): Promise<FrequentVisitor>;
    deactivate(id: string): Promise<FrequentVisitor>;
    findAll(tenantId: string): Promise<FrequentVisitor[]>;
}
