import { AcessRequest, AcessRequestStatus, CreateAcessRequestDTO, UpdateAcessRequestDTO } from "../models/AccessRequest";
import { IAccessRequestRepository } from "../repositories/IAccessRequestRepository";

class AcessRequestService {

    constructor(private repository: IAccessRequestRepository) { }

    async create(data: CreateAcessRequestDTO): Promise<AcessRequest> {

        if (!data.guests || data.guests.length === 0) {
            throw new Error("guests cannot be empty");
        }

        if (data.type === 'SERVICE_PROVIDER' && !data.scheduledEndAt) {
            throw new Error("scheduledEndAt is required for SERVICE_PROVIDER");
        }

        return this.repository.create({ ...data, status: 'PENDING' });
    }

    async confirm(id: string, situatorRef: string): Promise<AcessRequest> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error("AccessRequest not found");
        }

        return this.repository.update(id, { status: 'CONFIRMED', situatorRef });
    }

    async cancel(id: string): Promise<AcessRequest> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error("AccessRequest not found");
        }

        if (existing.status !== 'PENDING') {
            throw new Error("Only PENDING access requests can be cancelled");
        }

        return this.repository.update(id, { status: 'CANCELLED' });
    }

    async update(id: string, data: UpdateAcessRequestDTO): Promise<AcessRequest> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error("AccessRequest not found");
        }

        return this.repository.update(id, data);
    }

    async findById(id: string): Promise<AcessRequest> {

        const acessRequest = await this.repository.findById(id);

        if (!acessRequest) {
            throw new Error("AccessRequest not found");
        }

        return acessRequest;
    }

    async findByResidentId(residentId: string): Promise<AcessRequest[]> {

        return this.repository.findByResidentId(residentId);
    }

    async findAll(tenantId: string, status?: AcessRequestStatus): Promise<AcessRequest[]> {

        if (status) {
            return this.repository.findByStatus(tenantId, status);
        }

        return this.repository.findAll(tenantId);
    }
}

export default AcessRequestService;
