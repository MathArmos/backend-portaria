import { Apartment, CreateApartmentDTO, UpdateApartmentDTO } from '../models/Apartment';

export interface IApartmentRepository {
  create(data: CreateApartmentDTO): Promise<Apartment>;
  findById(id: string, tenantId: string): Promise<Apartment | null>;
  findByCondominiumId(
    condominiumId: string,
    tenantId: string,
    opts?: { includeInactive?: boolean },
  ): Promise<Apartment[]>;
  findByIdentifier(
    condominiumId: string,
    identifier: string,
    tenantId: string,
  ): Promise<Apartment | null>;
  update(id: string, tenantId: string, data: UpdateApartmentDTO): Promise<Apartment>;
  findAll(tenantId: string, opts?: { includeInactive?: boolean }): Promise<Apartment[]>;
}
