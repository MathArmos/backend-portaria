import { Resident, CreateResidentDTO, UpdateResidentDTO } from "../models/Resident";
import { IResidentRepository } from "../repositories/IResidentRepository";



class ResidentService {

    constructor(private repository: IResidentRepository) { }

    async create(data: CreateResidentDTO) {
        const normalizedPhone = this.normalizePhone(data.phone);
        await this.validateCreate({ ...data, phone: normalizedPhone });
        return this.repository.create({ ...data, phone: normalizedPhone });
    }

    async update(id: string, data: UpdateResidentDTO) {
        const existing = await this.repository.findById(id);

        if (!existing) throw new Error("Resident not found");

        if (data.phone && data.phone !== existing.phone) {
            const normalizedPhone = this.normalizePhone(data.phone);
            const phoneInUse = await this.repository.findByPhone(existing.tenantId, normalizedPhone);
            if (phoneInUse) throw new Error("Phone already exists");
            data = { ...data, phone: normalizedPhone };
        }

        return this.repository.update(id, data);
    }

    async delete(id: string): Promise<void> {
        const existing = await this.repository.findById(id);

        if (!existing) throw new Error("Resident not found");

        await this.repository.delete(id);
    }

    async findById(id: string): Promise<Resident> {
        const resident = await this.repository.findById(id);

        if (!resident) throw new Error("Resident not found");

        return resident;
    }

    async findByCondominiumId(condominiumId: string): Promise<Resident[]> {
        return this.repository.findByCondominiumId(condominiumId);
    }

    async findAll(tenantId: string): Promise<Resident[]> {
        return this.repository.findAll(tenantId);
    }

    async findByPhone(tenantId: string, phone: string): Promise<Resident | null> {
        const normalizedPhone = this.normalizePhone(phone);
        return this.repository.findByPhone(tenantId, normalizedPhone);
    }

    private normalizePhone(phone: string): string {
        return phone.replace(/[\s\-().+]/g, "");
    }

    private async validateCreate(data: CreateResidentDTO) {
        const [existingTenant, existingCondominium, existingPhone] = await Promise.all([
            this.repository.findById(data.tenantId),
            this.repository.findByCondominiumId(data.condominiumId),
            this.repository.findByPhone(data.tenantId, data.phone),
        ]);

        if (existingTenant) throw new Error("Resident already exists");
        if (existingCondominium) throw new Error("Condominium already has a resident");
        if (existingPhone) throw new Error("Phone already exists");
    }
}

export default ResidentService;