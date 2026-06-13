import { AccessRequest, AccessRequestStatus, CreateAccessRequestRepositoryDTO, Guest, UpdateAccessRequestDTO } from "../../models/AccessRequest";
import { IAccessRequestRepository } from "../IAccessRequestRepository";

class InMemoryAccessRequestRepository implements IAccessRequestRepository {

    public storage: AccessRequest[] = [];

    async create(data: CreateAccessRequestRepositoryDTO): Promise<AccessRequest> {

        const now = new Date();
        const accessRequestId = crypto.randomUUID();

        const guests: Guest[] = data.guests.map((g) => ({
            id: crypto.randomUUID(),
            accessRequestId,
            name: g.name,
            document: g.document,
            createdAt: now,
        }));

        const accessRequest: AccessRequest = {
            id: accessRequestId,
            tenantId: data.tenantId,
            residentId: data.residentId,
            condominiumId: data.condominiumId,
            actionId: data.actionId,
            type: data.type,
            scheduledAt: data.scheduledAt,
            scheduledEndAt: data.scheduledEndAt,
            allowReentry: data.allowReentry,
            status: data.status,
            guests,
            createdAt: now,
            updatedAt: now,
        };

        this.storage.push(accessRequest);

        return accessRequest;
    }

    async update(id: string, data: UpdateAccessRequestDTO): Promise<AccessRequest> {

        const index = this.storage.findIndex((r) => r.id === id);

        const updated: AccessRequest = {
            ...this.storage[index],
            ...data,
            updatedAt: new Date(),
        };

        this.storage[index] = updated;

        return updated;
    }

    async findById(tenantId: string, id: string): Promise<AccessRequest | null> {

        const accessRequest = this.storage.find((r) => r.tenantId === tenantId && r.id === id);

        return accessRequest ?? null;
    }

    async findByResidentId(tenantId: string, residentId: string): Promise<AccessRequest[]> {

        return this.storage.filter((r) => r.tenantId === tenantId && r.residentId === residentId);
    }

    async findAll(tenantId: string): Promise<AccessRequest[]> {

        return this.storage.filter((r) => r.tenantId === tenantId);
    }

    async findByStatus(tenantId: string, status: AccessRequestStatus): Promise<AccessRequest[]> {

        return this.storage.filter((r) => r.tenantId === tenantId && r.status === status);
    }
}

export default InMemoryAccessRequestRepository;
