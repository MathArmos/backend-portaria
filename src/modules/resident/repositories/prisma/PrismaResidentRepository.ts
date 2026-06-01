import { PrismaClient } from '@prisma/client';
import { Resident, CreateResidentDTO, UpdateResidentDTO } from '../../models/Resident';
import { IResidentRepository } from '../IResidentRepository';

export class PrismaResidentRepository implements IResidentRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateResidentDTO): Promise<Resident> {

        return this.prisma.resident.create({ data });
    }

    async update(id: string, data: UpdateResidentDTO): Promise<Resident> {

        return this.prisma.resident.update({
            where: { id },
            data,
        });
    }

    async delete(id: string): Promise<void> {

        await this.prisma.resident.delete({ where: { id } });
    }

    async findById(id: string, tenantId: string): Promise<Resident | null> {

        return this.prisma.resident.findFirst({ where: { id, tenantId } });
    }

    async findByPhone(tenantId: string, phone: string): Promise<Resident | null> {

        return this.prisma.resident.findUnique({
            where: { tenantId_phone: { tenantId, phone } },
        });
    }

    async findByCondominiumId(tenantId: string, condominiumId: string): Promise<Resident[]> {

        return this.prisma.resident.findMany({ where: { tenantId, condominiumId } });
    }

    async findAll(tenantId: string): Promise<Resident[]> {

        return this.prisma.resident.findMany({ where: { tenantId } });
    }
}
