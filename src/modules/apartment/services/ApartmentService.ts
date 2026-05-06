import { Apartment, CreateApartmentDTO, UpdateApartmentDTO } from '../models/Apartment';
import { IApartmentRepository } from '../repositories/IApartmentRepository';

class ApartmentService {

    constructor(private repository: IApartmentRepository) {}

    async create(data: CreateApartmentDTO): Promise<Apartment> {

        const existing = await this.repository.findByIdentifier(data.condominiumId, data.identifier, data.tenantId);

        if (existing) {
            throw new Error('Apartment with this identifier already exists in the condominium');
        }

        return this.repository.create(data);
    }

    async findById(id: string, tenantId: string): Promise<Apartment> {

        const apartment = await this.repository.findById(id, tenantId);

        if (!apartment) {
            throw new Error('Apartment not found');
        }

        return apartment;
    }

    async findByCondominiumId(condominiumId: string, tenantId: string, opts?: { includeInactive?: boolean }): Promise<Apartment[]> {

        return this.repository.findByCondominiumId(condominiumId, tenantId, opts);
    }

    async findAll(tenantId: string, opts?: { includeInactive?: boolean }): Promise<Apartment[]> {

        return this.repository.findAll(tenantId, opts);
    }

    async update(id: string, tenantId: string, data: UpdateApartmentDTO): Promise<Apartment> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Apartment not found');
        }

        return this.repository.update(id, tenantId, data);
    }

    async softDelete(id: string, tenantId: string): Promise<Apartment> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Apartment not found');
        }

        return this.repository.update(id, tenantId, { active: false });
    }
}

export default ApartmentService;
