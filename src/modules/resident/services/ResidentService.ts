import { Resident, CreateResidentDTO, UpdateResidentDTO } from "../models/Resident";
import { IResidentRepository } from "../repositories/IResidentRepository";
import { IApartmentRepository } from "../../apartment/repositories/IApartmentRepository";

class ResidentService {

    constructor(
        private repository: IResidentRepository,
        private apartmentRepository: IApartmentRepository,
    ) { }

    async create(data: CreateResidentDTO) {

        await this.validateApartment(data.apartmentId, data.tenantId, data.condominiumId);

        const normalizedPhone = this.normalizePhone(data.phone);
        await this.validateCreate({ ...data, phone: normalizedPhone });

        return this.repository.create({ ...data, phone: normalizedPhone });
    }

    async update(id: string, tenantId: string, data: UpdateResidentDTO) {
        const existing = await this.repository.findById(id, tenantId);

        if (!existing) throw new Error("Resident not found");

        if (data.apartmentId && data.apartmentId !== existing.apartmentId) {
            await this.validateApartment(data.apartmentId, existing.tenantId, existing.condominiumId);
        }

        if (data.phone && data.phone !== existing.phone) {
            const normalizedPhone = this.normalizePhone(data.phone);
            const phoneInUse = await this.repository.findByPhone(existing.tenantId, normalizedPhone);
            if (phoneInUse) throw new Error("Phone already exists");
            data = { ...data, phone: normalizedPhone };
        }

        return this.repository.update(id, data);
    }

    async delete(id: string, tenantId: string): Promise<void> {
        const existing = await this.repository.findById(id, tenantId);

        if (!existing) throw new Error("Resident not found");

        await this.repository.delete(id);
    }

    async findById(id: string, tenantId: string): Promise<Resident> {
        const resident = await this.repository.findById(id, tenantId);

        if (!resident) throw new Error("Resident not found");

        return resident;
    }

    async findByCondominiumId(tenantId: string, condominiumId: string): Promise<Resident[]> {
        return this.repository.findByCondominiumId(tenantId, condominiumId);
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
        const existingPhone = await this.repository.findByPhone(data.tenantId, data.phone);

        if (existingPhone) throw new Error("Phone already exists");
    }

    private async validateApartment(apartmentId: string, tenantId: string, condominiumId: string): Promise<void> {

        const apt = await this.apartmentRepository.findById(apartmentId, tenantId);

        if (!apt) throw new Error('Apartment not found');

        if (apt.condominiumId !== condominiumId) throw new Error('Apartment does not belong to the specified condominium');
    }
}

export default ResidentService;