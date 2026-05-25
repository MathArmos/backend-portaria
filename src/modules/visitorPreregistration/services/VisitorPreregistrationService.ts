import {
    VisitorPreregistration,
    CreateVisitorPreregistrationDTO,
} from '../models/VisitorPreregistration';
import { IVisitorPreregistrationRepository } from '../repositories/IVisitorPreregistrationRepository';
import { IVisitorPreregistrationGateway } from '../../../shared/contracts/IVisitorPreregistrationGateway';

class VisitorPreregistrationService implements IVisitorPreregistrationGateway {
    constructor(private repository: IVisitorPreregistrationRepository) {}

    async create(data: CreateVisitorPreregistrationDTO): Promise<VisitorPreregistration> {

        if (!data.name || data.name.trim().length === 0 || data.name.length > 120) {
            throw new Error('Invalid name: must be a non-empty string up to 120 characters.');
        }

        if (data.situatorPersonId <= 0) {
            throw new Error('Invalid situatorPersonId: must be a positive integer.');
        }

        if (data.type !== 'VISITOR' && data.type !== 'SERVICE_PROVIDER') {
            throw new Error(`Invalid type: ${data.type}.`);
        }

        return this.repository.create(data);
    }

    async findById(tenantId: string, id: string): Promise<VisitorPreregistration> {

        const result = await this.repository.findById(tenantId, id);

        if (!result) {
            throw new Error('VisitorPreregistration not found.');
        }

        return result;
    }

    async findByResidentId(
        tenantId: string,
        residentId: string,
    ): Promise<VisitorPreregistration[]> {

        return this.repository.findByResidentId(tenantId, residentId);
    }
}

export default VisitorPreregistrationService;
