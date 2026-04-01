import { AcessRequest, AcessRequestStatus, CreateAcessRequestRepositoryDTO, UpdateAcessRequestDTO } from "../models/AccessRequest"

export interface IAccessRequestRepository {
    create(data: CreateAcessRequestRepositoryDTO): Promise<AcessRequest>;
    update(id: string, data: UpdateAcessRequestDTO): Promise<AcessRequest>;
    findByResidentId(residentId: string): Promise<AcessRequest[]>;
    findById(id: string): Promise<AcessRequest | null>;
    findAll(tenantId: string): Promise<AcessRequest[]>;
    findByStatus(tenantId: string, status: AcessRequestStatus): Promise<AcessRequest[]>;
}