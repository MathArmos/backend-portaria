import { Syndic, CreateSyndicDTO, UpdateSyndicDTO } from '../models/Syndic';
import { ISyndicRepository } from '../repositories/ISyndicRepository';
import { TenantReferenceValidator } from '../../../shared/validation/TenantReferenceValidator';

class SyndicService {

    constructor(
        private repository: ISyndicRepository,
        private referenceValidator: TenantReferenceValidator,
    ) {}

    async create(data: CreateSyndicDTO): Promise<Syndic> {

        await this.referenceValidator.assertReferences(
            { condominiumId: data.condominiumId, residentId: data.residentId },
            data.tenantId,
        );

        return this.repository.create(data);
    }

    async findById(id: string, tenantId: string): Promise<Syndic> {

        const syndic = await this.repository.findById(id, tenantId);

        if (!syndic) {
            throw new Error('Syndic not found');
        }

        return syndic;
    }

    async findAll(tenantId: string): Promise<Syndic[]> {

        return this.repository.findAll(tenantId);
    }

    async findActiveByPhone(phoneNumber: string, tenantId: string): Promise<Syndic[]> {

        const syndics = await this.repository.findByPhone(phoneNumber, tenantId);

        const now = new Date();

        return syndics.filter((s) => s.mandateEnd === null || s.mandateEnd > now);
    }

    async update(id: string, tenantId: string, data: UpdateSyndicDTO): Promise<Syndic> {

        await this.findById(id, tenantId);

        await this.referenceValidator.assertReferences(
            { residentId: data.residentId },
            tenantId,
        );

        return this.repository.update(id, data);
    }

    async delete(id: string, tenantId: string): Promise<void> {

        await this.findById(id, tenantId);

        return this.repository.delete(id);
    }
}

export default SyndicService;
