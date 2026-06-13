import { Resident, CreateResidentDTO, UpdateResidentDTO } from "../../models/Resident";
import { IResidentRepository } from "../IResidentRepository";

class InMemoryResidentRepository implements IResidentRepository {
    public storage: Resident[] = [];

    async create(data: CreateResidentDTO): Promise<Resident> {
        const resident: Resident = {
            id: crypto.randomUUID(),
            ...data,
            active: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        this.storage.push(resident);

        return resident;
    }

    async update(id: string, data: UpdateResidentDTO): Promise<Resident> {
        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = { ...this.storage[index], ...data, updatedAt: new Date() };

        return this.storage[index];
    }

    async delete(id: string): Promise<void> {
        const index = this.storage.findIndex((item) => item.id === id);
        this.storage[index] = { ...this.storage[index], active: false, updatedAt: new Date() };
    }

    async findById(id: string, tenantId: string): Promise<Resident | null> {
        return this.storage.find((item) => item.id === id && item.tenantId === tenantId) || null;
    }

    async findByPhone(tenantId: string, phone: string): Promise<Resident | null> {
        return this.storage.find((item) => item.tenantId === tenantId && item.phone === phone) || null;
    }

    async findByCondominiumId(tenantId: string, condominiumId: string): Promise<Resident[]> {
        return this.storage.filter((item) => item.tenantId === tenantId && item.condominiumId === condominiumId);
    }

    async findAll(tenantId: string): Promise<Resident[]> {
        return this.storage.filter((item) => item.tenantId === tenantId);
    }
}

export default InMemoryResidentRepository;
