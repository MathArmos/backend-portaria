import { Condominium, CreateCondominiumDTO, UpdateCondominiumDTO } from "../models/Condominium";

export interface ICondominiumRepository {
    create(data: CreateCondominiumDTO): Promise<Condominium>;
    update(id: string, data: UpdateCondominiumDTO): Promise<Condominium>;
    delete(id: string): Promise<void>;
    findById(id: string, tenantId: string): Promise<Condominium | null>;
    findByTenantId(tenantId: string): Promise<Condominium[]>;
    findByName(tenantId: string, name: string): Promise<Condominium | null>;
    findAll(tenantId: string): Promise<Condominium[]>;
}