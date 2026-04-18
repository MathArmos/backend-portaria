import { Syndic, CreateSyndicRepositoryDTO, UpdateSyndicDTO } from '../models/Syndic';

export interface ISyndicRepository {
    create(data: CreateSyndicRepositoryDTO): Promise<Syndic>;
    findById(id: string, tenantId: string): Promise<Syndic | null>;
    findByPhone(phoneNumber: string, tenantId: string): Promise<Syndic[]>;
    findAll(tenantId: string): Promise<Syndic[]>;
    update(id: string, data: UpdateSyndicDTO): Promise<Syndic>;
    delete(id: string): Promise<void>;
}
