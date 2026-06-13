import { PrismaClient } from '@prisma/client';
import { Action, ActionStatus, ActionType, CreateActionDTO } from '../../models/Action';
import { IActionRepository } from '../IActionRepository';

export class PrismaActionRepository implements IActionRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateActionDTO): Promise<Action> {

        return this.prisma.action.create({ data: data as never }) as unknown as Action;
    }

    async findById(id: string): Promise<Action | null> {

        return this.prisma.action.findUnique({ where: { id } }) as unknown as Action | null;
    }

    async findBySessionId(sessionId: string): Promise<Action[]> {

        return this.prisma.action.findMany({ where: { sessionId } }) as unknown as Action[];
    }

    async findAll(tenantId: string): Promise<Action[]> {

        return this.prisma.action.findMany({ where: { tenantId } }) as unknown as Action[];
    }

    async markAsExecuted(id: string, result: Record<string, unknown>): Promise<Action> {

        return this.prisma.action.update({
            where: { id },
            data: {
                status: 'EXECUTED',
                result: result as never,
                executedAt: new Date(),
            },
        }) as unknown as Action;
    }

    async markAsFailed(id: string, result?: Record<string, unknown>): Promise<Action> {

        return this.prisma.action.update({
            where: { id },
            data: {
                status: 'FAILED',
                result: (result ?? null) as never,
                executedAt: new Date(),
            },
        }) as unknown as Action;
    }

    async countByTypeAndStatus(tenantId: string, type: ActionType, status: ActionStatus, since: Date): Promise<number> {

        return this.prisma.action.count({
            where: { tenantId, type: type as any, status: status as any, executedAt: { gte: since } },
        });
    }
}
