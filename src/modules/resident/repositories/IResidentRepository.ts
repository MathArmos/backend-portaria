import { Resident, CreateResidentDTO, UpdateResidentDTO } from "../models/Resident";

export interface IResidentRepository {
    create(data: CreateResidentDTO): Promise<Resident>;
    update(id: string, data: UpdateResidentDTO): Promise<Resident>;
    delete(id: string): Promise<void>;
    findById(id: string): Promise<Resident | null>;
    findByPhone(tenantId: string, phone: string): Promise<Resident | null>;
    findByCondominiumId(condominiumId: string): Promise<Resident[]>;
    findAll(tenantId: string): Promise<Resident[]>;
}