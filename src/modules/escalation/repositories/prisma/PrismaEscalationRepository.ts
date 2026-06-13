import { PrismaClient } from '@prisma/client';
import {
    Escalation,
    EscalationReason,
    EscalationStatus,
    CreateEscalationRepositoryDTO,
    UpdateEscalationDTO,
    Review,
    CreateReviewDTO,
} from '../../models/Escalation';
import { IEscalationRepository } from '../IEscalationRepository';

export class PrismaEscalationRepository implements IEscalationRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateEscalationRepositoryDTO): Promise<Escalation> {

        return this.prisma.escalation.create({ data }) as unknown as Escalation;
    }

    async update(id: string, data: UpdateEscalationDTO): Promise<Escalation> {

        return this.prisma.escalation.update({
            where: { id },
            data,
        }) as unknown as Escalation;
    }

    async findById(id: string, tenantId: string): Promise<Escalation | null> {

        return this.prisma.escalation.findFirst({ where: { id, tenantId } }) as unknown as Escalation | null;
    }

    async findAll(tenantId: string): Promise<Escalation[]> {

        return this.prisma.escalation.findMany({ where: { tenantId } }) as unknown as Escalation[];
    }

    async findByStatus(tenantId: string, status: EscalationStatus): Promise<Escalation[]> {

        return this.prisma.escalation.findMany({ where: { tenantId, status } }) as unknown as Escalation[];
    }

    async findBySessionId(sessionId: string): Promise<Escalation[]> {

        return this.prisma.escalation.findMany({ where: { sessionId } }) as unknown as Escalation[];
    }

    async findByResidentId(residentId: string, tenantId: string): Promise<Escalation[]> {

        return this.prisma.escalation.findMany({ where: { residentId, tenantId } }) as unknown as Escalation[];
    }

    async createReview(data: CreateReviewDTO): Promise<Review> {

        return this.prisma.review.create({ data }) as unknown as Review;
    }

    async findReviewByEscalationId(escalationId: string): Promise<Review | null> {

        return this.prisma.review.findFirst({ where: { escalationId } }) as unknown as Review | null;
    }

    async groupByReason(tenantId: string, since: Date): Promise<Array<{ reason: EscalationReason; count: number }>> {

        const rows = await this.prisma.escalation.groupBy({
            by: ['reason'],
            where: { tenantId, createdAt: { gte: since } },
            _count: { reason: true },
            orderBy: { _count: { reason: 'desc' } },
        });

        return rows.map((row) => ({
            reason: row.reason as EscalationReason,
            count: row._count.reason,
        }));
    }
}
