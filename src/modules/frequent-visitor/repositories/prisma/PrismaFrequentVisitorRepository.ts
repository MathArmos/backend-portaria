import { PrismaClient } from '@prisma/client';
import { FrequentVisitor, CreateFrequentVisitorDTO, UpdateFrequentVisitorDTO } from '../../models/FrequentVisitor';
import { IFrequentVisitorRepository } from '../IFrequentVisitorRepository';

export class PrismaFrequentVisitorRepository implements IFrequentVisitorRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateFrequentVisitorDTO): Promise<FrequentVisitor> {
        return this.prisma.frequentVisitor.create({
            data: {
                tenantId: data.tenantId,
                residentId: data.residentId,
                name: data.name,
                alias: data.alias ?? null,
                phone: data.phone ?? null,
                document: data.document ?? null,
            },
        });
    }

    async findById(id: string, tenantId: string): Promise<FrequentVisitor | null> {
        return this.prisma.frequentVisitor.findFirst({
            where: { id, tenantId },
        });
    }

    async findByResidentId(residentId: string, tenantId: string): Promise<FrequentVisitor[]> {
        return this.prisma.frequentVisitor.findMany({
            where: { residentId, tenantId, active: true },
        });
    }

    async findByAlias(residentId: string, alias: string): Promise<FrequentVisitor | null> {
        return this.prisma.frequentVisitor.findFirst({
            where: { residentId, alias, active: true },
        });
    }

    async findByName(residentId: string, name: string): Promise<FrequentVisitor | null> {
        return this.prisma.frequentVisitor.findFirst({
            where: { residentId, name },
        });
    }

    async update(id: string, data: UpdateFrequentVisitorDTO): Promise<FrequentVisitor> {
        return this.prisma.frequentVisitor.update({
            where: { id },
            data,
        });
    }

    async deactivate(id: string): Promise<FrequentVisitor> {
        return this.prisma.frequentVisitor.update({
            where: { id },
            data: { active: false },
        });
    }

    async findAll(tenantId: string): Promise<FrequentVisitor[]> {
        return this.prisma.frequentVisitor.findMany({
            where: { tenantId, active: true },
        });
    }
}
