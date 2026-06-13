import { PrismaClient } from '@prisma/client';
import { Session, CreateSessionRepositoryDTO, SessionStatus } from '../../models/Session';
import { ISessionRepository } from '../ISessionRepository';

export class PrismaSessionRepository implements ISessionRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateSessionRepositoryDTO): Promise<Session> {

        return this.prisma.session.create({ data });
    }

    async findById(id: string, tenantId: string): Promise<Session | null> {

        return this.prisma.session.findFirst({ where: { id, tenantId } });
    }

    async findActiveByPhone(tenantId: string, phone: string): Promise<Session | null> {

        return this.prisma.session.findFirst({
            where: { tenantId, phone, status: 'ACTIVE' },
        });
    }

    async findOpenByPhone(tenantId: string, phone: string): Promise<Session | null> {

        return this.prisma.session.findFirst({
            where: { tenantId, phone, status: { not: 'CLOSED' } },
        });
    }

    async findByStatus(tenantId: string, status: SessionStatus): Promise<Session[]> {

        return this.prisma.session.findMany({ where: { tenantId, status } });
    }

    async updateStatus(id: string, tenantId: string, status: SessionStatus): Promise<Session> {

        await this.prisma.session.updateMany({ where: { id, tenantId }, data: { status } });

        return this.prisma.session.findFirst({ where: { id, tenantId } }) as Promise<Session>;
    }

    async updateLastWamid(id: string, tenantId: string, wamid: string): Promise<Session> {

        await this.prisma.session.updateMany({ where: { id, tenantId }, data: { lastWamid: wamid } });

        return this.prisma.session.findFirst({ where: { id, tenantId } }) as Promise<Session>;
    }

    async close(id: string, tenantId: string, closedAt: Date): Promise<Session> {

        await this.prisma.session.updateMany({ where: { id, tenantId }, data: { status: 'CLOSED', closedAt } });

        return this.prisma.session.findFirst({ where: { id, tenantId } }) as Promise<Session>;
    }

    async findAll(tenantId: string): Promise<Session[]> {

        return this.prisma.session.findMany({ where: { tenantId } });
    }

    async countByStatus(tenantId: string, status: string, since: Date): Promise<number> {

        return this.prisma.session.count({
            where: { tenantId, status: status as any, startedAt: { gte: since } },
        });
    }

    async countTotal(tenantId: string, since: Date): Promise<number> {

        return this.prisma.session.count({
            where: { tenantId, startedAt: { gte: since } },
        });
    }
}
