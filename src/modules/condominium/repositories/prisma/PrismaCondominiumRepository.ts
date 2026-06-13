import { PrismaClient } from '@prisma/client';
import { Condominium, CreateCondominiumDTO, UpdateCondominiumDTO } from '../../models/Condominium';
import { ICondominiumRepository } from '../ICondominium';

export class PrismaCondominiumRepository implements ICondominiumRepository {
    constructor(private prisma: PrismaClient) { }

    async create(data: CreateCondominiumDTO): Promise<Condominium> {

        return this.prisma.condominium.create({ data }) as unknown as Condominium;
    }

    async update(id: string, data: UpdateCondominiumDTO): Promise<Condominium> {

        return this.prisma.condominium.update({
            where: { id },
            data: data as any,
        }) as unknown as Condominium;
    }

    async delete(id: string): Promise<void> {

        await this.prisma.condominium.delete({ where: { id } });
    }

    async findById(id: string, tenantId: string): Promise<Condominium | null> {

        return this.prisma.condominium.findFirst({ where: { id, tenantId } }) as unknown as Condominium | null;
    }

    async findByTenantId(tenantId: string): Promise<Condominium[]> {

        return this.prisma.condominium.findMany({ where: { tenantId } }) as unknown as Condominium[];
    }

    async findByName(tenantId: string, name: string): Promise<Condominium | null> {

        return this.prisma.condominium.findFirst({
            where: { tenantId, name },
        }) as unknown as Condominium | null;
    }

    async findAll(tenantId: string): Promise<Condominium[]> {

        return this.prisma.condominium.findMany({ where: { tenantId } }) as unknown as Condominium[];
    }
}
