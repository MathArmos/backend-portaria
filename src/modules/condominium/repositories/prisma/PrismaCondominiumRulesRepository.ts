import { PrismaClient } from '@prisma/client';
import { CondominiumRules, CreateCondominiumRulesDTO, UpdateCondominiumRulesDTO } from '../../models/CondominiumRules';
import { ICondominiumRulesRepository } from '../ICondominiumRules';

export class PrismaCondominiumRulesRepository implements ICondominiumRulesRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateCondominiumRulesDTO): Promise<CondominiumRules> {

        return this.prisma.condominiumRules.create({ data });
    }

    async findByCondominiumId(condominiumId: string): Promise<CondominiumRules | null> {

        return this.prisma.condominiumRules.findUnique({ where: { condominiumId } });
    }

    async update(id: string, data: UpdateCondominiumRulesDTO): Promise<CondominiumRules> {

        return this.prisma.condominiumRules.update({
            where: { id },
            data,
        });
    }

    async delete(id: string): Promise<void> {

        await this.prisma.condominiumRules.delete({ where: { id } });
    }
}
