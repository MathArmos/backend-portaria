import { PrismaClient } from '@prisma/client';
import { Operator, CreateOperatorRepositoryDTO, UpdateOperatorDTO } from '../../models/Operator';
import { IOperatorRepository } from '../IOperatorRepository';

export class PrismaOperatorRepository implements IOperatorRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateOperatorRepositoryDTO): Promise<Operator> {
        return this.prisma.operator.create({ data }) as unknown as Operator;
    }

    async findById(id: string, tenantId: string): Promise<Operator | null> {
        return this.prisma.operator.findFirst({ where: { id, tenantId } }) as unknown as Operator | null;
    }

    async findByEmail(email: string, tenantId: string): Promise<Operator | null> {
        return this.prisma.operator.findUnique({ where: { tenantId_email: { tenantId, email } } }) as unknown as Operator | null;
    }

    async findAll(tenantId: string): Promise<Operator[]> {
        return this.prisma.operator.findMany({ where: { tenantId } }) as unknown as Operator[];
    }

    async update(id: string, tenantId: string, data: UpdateOperatorDTO, opts?: { bumpTokenVersion?: boolean }): Promise<Operator> {
        const updateData: Record<string, unknown> = { ...data };
        if (opts?.bumpTokenVersion) {
            updateData.tokenVersion = { increment: 1 };
        }
        await this.prisma.operator.updateMany({ where: { id, tenantId }, data: updateData as never });
        const updated = await this.prisma.operator.findFirst({ where: { id, tenantId } });
        if (!updated) throw new Error('Operator not found');
        return updated as unknown as Operator;
    }

    async delete(id: string, tenantId: string): Promise<void> {
        await this.prisma.operator.deleteMany({ where: { id, tenantId } });
    }

    async updatePasswordAndBumpToken(id: string, tenantId: string, passwordHash: string): Promise<void> {
        await this.prisma.operator.updateMany({
            where: { id, tenantId },
            data: { passwordHash, tokenVersion: { increment: 1 } },
        });
    }
}
