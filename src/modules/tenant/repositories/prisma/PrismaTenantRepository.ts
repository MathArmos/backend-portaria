import { PrismaClient } from '@prisma/client';
import { Tenant, CreateTenantDTO, UpdateTenantDTO } from '../../models/Tenant';
import { ITenantRepository } from '../ITenantRepository';

export class PrismaTenantRepository implements ITenantRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateTenantDTO): Promise<Tenant> {

        return this.prisma.tenant.create({ data }) as unknown as Tenant;
    }

    async update(id: string, data: UpdateTenantDTO): Promise<Tenant> {

        return this.prisma.tenant.update({
            where: { id },
            data,
        }) as unknown as Tenant;
    }

    async delete(id: string): Promise<void> {

        await this.prisma.tenant.delete({ where: { id } });
    }

    async findById(id: string): Promise<Tenant | null> {

        return this.prisma.tenant.findUnique({ where: { id } }) as Promise<Tenant | null>;
    }

    async findByDocument(document: string): Promise<Tenant | null> {

        return this.prisma.tenant.findUnique({ where: { document } }) as Promise<Tenant | null>;
    }

    async findByEmail(email: string): Promise<Tenant | null> {

        return this.prisma.tenant.findFirst({ where: { email } }) as Promise<Tenant | null>;
    }

    async findBySlug(slug: string): Promise<Tenant | null> {

        return this.prisma.tenant.findUnique({ where: { slug } }) as Promise<Tenant | null>;
    }

    async findAll(): Promise<Tenant[]> {

        return this.prisma.tenant.findMany() as unknown as Tenant[];
    }

    async updatePasswordAndBumpToken(id: string, passwordHash: string): Promise<void> {
        await this.prisma.tenant.update({
            where: { id },
            data: { passwordHash, tokenVersion: { increment: 1 } },
        });
    }
}
