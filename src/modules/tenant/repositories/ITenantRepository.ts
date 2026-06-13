import { Tenant, CreateTenantDTO, UpdateTenantDTO } from "../models/Tenant";

export interface ITenantRepository {
    create(data: CreateTenantDTO): Promise<Tenant>;
    update(id: string, data: UpdateTenantDTO): Promise<Tenant>;
    delete(id: string): Promise<void>;
    findById(id: string): Promise<Tenant | null>;
    findByDocument(document: string): Promise<Tenant | null>;
    findByEmail(email: string): Promise<Tenant | null>;
    findBySlug(slug: string): Promise<Tenant | null>;
    findAll(): Promise<Tenant[]>;
    updatePasswordAndBumpToken(id: string, passwordHash: string): Promise<void>;
}