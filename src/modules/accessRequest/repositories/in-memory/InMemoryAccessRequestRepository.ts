import { AcessRequest, AcessRequestStatus, CreateAcessRequestRepositoryDTO, Guest, UpdateAcessRequestDTO } from "../../models/AccessRequest";
import { IAccessRequestRepository } from "../IAccessRequestRepository";

class InMemoryAccessRequestRepository implements IAccessRequestRepository {

    public storage: AcessRequest[] = [];

    async create(data: CreateAcessRequestRepositoryDTO): Promise<AcessRequest> {

        const now = new Date();
        const acessRequestId = crypto.randomUUID();

        const guests: Guest[] = data.guests.map((g) => ({
            id: crypto.randomUUID(),
            acessRequestId,
            name: g.name,
            document: g.document,
            createdAt: now,
        }));

        const acessRequest: AcessRequest = {
            id: acessRequestId,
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

        this.storage.push(acessRequest);

        return acessRequest;
    }

    async update(id: string, data: UpdateAcessRequestDTO): Promise<AcessRequest> {

        const index = this.storage.findIndex((r) => r.id === id);

        const updated: AcessRequest = {
            ...this.storage[index],
            ...data,
            updatedAt: new Date(),
        };

        this.storage[index] = updated;

        return updated;
    }

    async findById(id: string): Promise<AcessRequest | null> {

        const acessRequest = this.storage.find((r) => r.id === id);

        return acessRequest ?? null;
    }

    async findByResidentId(residentId: string): Promise<AcessRequest[]> {

        return this.storage.filter((r) => r.residentId === residentId);
    }

    async findAll(tenantId: string): Promise<AcessRequest[]> {

        return this.storage.filter((r) => r.tenantId === tenantId);
    }

    async findByStatus(tenantId: string, status: AcessRequestStatus): Promise<AcessRequest[]> {

        return this.storage.filter((r) => r.tenantId === tenantId && r.status === status);
    }
}

export default InMemoryAccessRequestRepository;
