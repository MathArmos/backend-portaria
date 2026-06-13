import { PrismaClient } from '@prisma/client';
import { Apartment, CreateApartmentDTO, UpdateApartmentDTO } from '../../models/Apartment';
import { IApartmentRepository } from '../IApartmentRepository';

export class PrismaApartmentRepository implements IApartmentRepository {

    constructor(private prisma: PrismaClient) {}

    async create(data: CreateApartmentDTO): Promise<Apartment> {

        return this.prisma.apartment.create({ data }) as unknown as Apartment;
    }

    async findById(id: string, tenantId: string): Promise<Apartment | null> {

        return this.prisma.apartment.findFirst({ where: { id, tenantId } }) as unknown as Apartment | null;
    }

    async findByCondominiumId(condominiumId: string, tenantId: string, opts?: { includeInactive?: boolean }): Promise<Apartment[]> {

        return this.prisma.apartment.findMany({
            where: {
                condominiumId,
                tenantId,
                ...(opts?.includeInactive ? {} : { active: true }),
            },
        }) as unknown as Apartment[];
    }

    async findByIdentifier(condominiumId: string, identifier: string, tenantId: string): Promise<Apartment | null> {

        return this.prisma.apartment.findFirst({
            where: { condominiumId, identifier, tenantId },
        }) as unknown as Apartment | null;
    }

    async update(id: string, tenantId: string, data: UpdateApartmentDTO): Promise<Apartment> {

        return this.prisma.apartment.update({
            where: { id, tenantId },
            data,
        }) as unknown as Apartment;
    }

    async findAll(tenantId: string, opts?: { includeInactive?: boolean }): Promise<Apartment[]> {

        return this.prisma.apartment.findMany({
            where: {
                tenantId,
                ...(opts?.includeInactive ? {} : { active: true }),
            },
        }) as unknown as Apartment[];
    }
}

export default PrismaApartmentRepository;
