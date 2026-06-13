import { PrismaClient } from '@prisma/client';
import { Syndic, CreateSyndicRepositoryDTO, UpdateSyndicDTO } from '../../models/Syndic';
import { ISyndicRepository } from '../ISyndicRepository';

export class PrismaSyndicRepository implements ISyndicRepository {

    constructor(private prisma: PrismaClient) {}

    async create(data: CreateSyndicRepositoryDTO): Promise<Syndic> {

        return this.prisma.syndic.create({ data }) as unknown as Syndic;
    }

    async findById(id: string, tenantId: string): Promise<Syndic | null> {

        return this.prisma.syndic.findFirst({ where: { id, tenantId } }) as unknown as Syndic | null;
    }

    async findByPhone(phoneNumber: string, tenantId: string): Promise<Syndic[]> {

        return this.prisma.syndic.findMany({ where: { phoneNumber, tenantId } }) as unknown as Syndic[];
    }

    async findAll(tenantId: string): Promise<Syndic[]> {

        return this.prisma.syndic.findMany({ where: { tenantId } }) as unknown as Syndic[];
    }

    async update(id: string, data: UpdateSyndicDTO): Promise<Syndic> {

        return this.prisma.syndic.update({
            where: { id },
            data,
        }) as unknown as Syndic;
    }

    async delete(id: string): Promise<void> {

        await this.prisma.syndic.delete({ where: { id } });
    }
}
