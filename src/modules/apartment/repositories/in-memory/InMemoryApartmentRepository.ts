import { Apartment, CreateApartmentDTO, UpdateApartmentDTO } from '../../models/Apartment';
import { IApartmentRepository } from '../IApartmentRepository';

export class InMemoryApartmentRepository implements IApartmentRepository {
    public storage: Apartment[] = [];

    async create(data: CreateApartmentDTO): Promise<Apartment> {

        const apartment: Apartment = {
            id: crypto.randomUUID(),
            ...data,
            active: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        this.storage.push(apartment);

        return apartment;
    }

    async findById(id: string, tenantId: string): Promise<Apartment | null> {

        return this.storage.find((item) => item.id === id && item.tenantId === tenantId) || null;
    }

    async findByCondominiumId(condominiumId: string, tenantId: string, opts?: { includeInactive?: boolean }): Promise<Apartment[]> {

        return this.storage.filter((item) => {

            if (item.condominiumId !== condominiumId || item.tenantId !== tenantId) {
                return false;
            }

            if (!opts?.includeInactive && !item.active) {
                return false;
            }

            return true;
        });
    }

    async findByIdentifier(condominiumId: string, identifier: string, tenantId: string): Promise<Apartment | null> {

        return (
            this.storage.find(
                (item) => item.condominiumId === condominiumId && item.identifier === identifier && item.tenantId === tenantId,
            ) || null
        );
    }

    async update(id: string, tenantId: string, data: UpdateApartmentDTO): Promise<Apartment> {

        const index = this.storage.findIndex((item) => item.id === id && item.tenantId === tenantId);

        this.storage[index] = { ...this.storage[index], ...data, updatedAt: new Date() };

        return this.storage[index];
    }

    async findAll(tenantId: string, opts?: { includeInactive?: boolean }): Promise<Apartment[]> {

        return this.storage.filter((item) => {

            if (item.tenantId !== tenantId) {
                return false;
            }

            if (!opts?.includeInactive && !item.active) {
                return false;
            }

            return true;
        });
    }
}
