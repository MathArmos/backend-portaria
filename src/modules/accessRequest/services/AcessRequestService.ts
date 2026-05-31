import { AccessRequest, AccessRequestStatus, CreateAccessRequestDTO, UpdateAccessRequestDTO } from "../models/AccessRequest";
import { IAccessRequestRepository } from "../repositories/IAccessRequestRepository";
import { TenantReferenceValidator } from "../../../shared/validation/TenantReferenceValidator";

class AccessRequestService {

    constructor(
        private repository: IAccessRequestRepository,
        private referenceValidator: TenantReferenceValidator,
    ) { }

    async create(data: CreateAccessRequestDTO): Promise<AccessRequest> {

        if (!data.guests || data.guests.length === 0) {
            throw new Error("guests cannot be empty");
        }

        if (data.type === 'SERVICE_PROVIDER' && !data.scheduledEndAt) {
            throw new Error("scheduledEndAt is required for SERVICE_PROVIDER");
        }

        await this.referenceValidator.assertReferences(
            { residentId: data.residentId, condominiumId: data.condominiumId },
            data.tenantId,
        );

        return this.repository.create({ ...data, status: 'PENDING' });
    }

    async confirm(tenantId: string, id: string, situatorRef: string): Promise<AccessRequest> {

        const existing = await this.repository.findById(tenantId, id);

        if (!existing) {
            throw new Error("AccessRequest not found");
        }

        return this.repository.update(id, { status: 'CONFIRMED', situatorRef });
    }

    async cancel(tenantId: string, id: string): Promise<AccessRequest> {

        const existing = await this.repository.findById(tenantId, id);

        if (!existing) {
            throw new Error("AccessRequest not found");
        }

        if (existing.status !== 'PENDING') {
            throw new Error("Only PENDING access requests can be cancelled");
        }

        return this.repository.update(id, { status: 'CANCELLED' });
    }

    async update(tenantId: string, id: string, data: UpdateAccessRequestDTO): Promise<AccessRequest> {

        const existing = await this.repository.findById(tenantId, id);

        if (!existing) {
            throw new Error("AccessRequest not found");
        }

        return this.repository.update(id, data);
    }

    async findById(tenantId: string, id: string): Promise<AccessRequest> {

        const accessRequest = await this.repository.findById(tenantId, id);

        if (!accessRequest) {
            throw new Error("AccessRequest not found");
        }

        return accessRequest;
    }

    async findByResidentId(tenantId: string, residentId: string): Promise<AccessRequest[]> {

        return this.repository.findByResidentId(tenantId, residentId);
    }

    async findAll(tenantId: string, status?: AccessRequestStatus): Promise<AccessRequest[]> {

        if (status) {
            return this.repository.findByStatus(tenantId, status);
        }

        return this.repository.findAll(tenantId);
    }
}

export default AccessRequestService;
