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

    async update(id: string, data: UpdateOperatorDTO): Promise<Operator> {
        return this.prisma.operator.update({ where: { id }, data }) as unknown as Operator;
    }

    async delete(id: string): Promise<void> {
        await this.prisma.operator.delete({ where: { id } });
    }
}
