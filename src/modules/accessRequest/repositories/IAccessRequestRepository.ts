import { AccessRequest, AccessRequestStatus, CreateAccessRequestRepositoryDTO, UpdateAccessRequestDTO } from "../models/AccessRequest";

export interface IAccessRequestRepository {
    create(data: CreateAccessRequestRepositoryDTO): Promise<AccessRequest>;
    update(id: string, data: UpdateAccessRequestDTO): Promise<AccessRequest>;
    findById(tenantId: string, id: string): Promise<AccessRequest | null>;
    findByResidentId(tenantId: string, residentId: string): Promise<AccessRequest[]>;
    findAll(tenantId: string): Promise<AccessRequest[]>;
    findByStatus(tenantId: string, status: AccessRequestStatus): Promise<AccessRequest[]>;
}
