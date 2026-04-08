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

    async updateStatus(id: string, status: SessionStatus): Promise<Session> {

        return this.prisma.session.update({
            where: { id },
            data: { status },
        });
    }

    async updateLastWamid(id: string, wamid: string): Promise<Session> {

        return this.prisma.session.update({
            where: { id },
            data: { lastWamid: wamid },
        });
    }

    async close(id: string, closedAt: Date): Promise<Session> {

        return this.prisma.session.update({
            where: { id },
            data: { status: 'CLOSED', closedAt },
        });
    }

    async findAll(tenantId: string): Promise<Session[]> {

        return this.prisma.session.findMany({ where: { tenantId } });
    }
}
