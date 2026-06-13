import { Action, ActionStatus, ActionType, CreateActionDTO } from '../../models/Action';
import { IActionRepository } from '../IActionRepository';

export class InMemoryActionRepository implements IActionRepository {
    public storage: Action[] = [];

    async create(data: CreateActionDTO): Promise<Action> {

        const action: Action = {
            id: crypto.randomUUID(),
            ...data,
            status: 'PENDING',
            result: null,
            executedAt: null,
            createdAt: new Date(),
        };

        this.storage.push(action);

        return action;
    }

    async findById(id: string): Promise<Action | null> {

        return this.storage.find((item) => item.id === id) ?? null;
    }

    async findBySessionId(sessionId: string): Promise<Action[]> {

        return this.storage.filter((item) => item.sessionId === sessionId);
    }

    async findAll(tenantId: string): Promise<Action[]> {

        return this.storage.filter((item) => item.tenantId === tenantId);
    }

    async markAsExecuted(id: string, result: Record<string, unknown>): Promise<Action> {

        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = {
            ...this.storage[index],
            status: 'EXECUTED',
            result,
            executedAt: new Date(),
        };

        return this.storage[index];
    }

    async markAsFailed(id: string, result?: Record<string, unknown>): Promise<Action> {

        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = {
            ...this.storage[index],
            status: 'FAILED',
            result: result ?? null,
            executedAt: new Date(),
        };

        return this.storage[index];
    }

    async countByTypeAndStatus(tenantId: string, type: ActionType, status: ActionStatus, since: Date): Promise<number> {

        return this.storage.filter(
            (item) =>
                item.tenantId === tenantId &&
                item.type === type &&
                item.status === status &&
                item.executedAt !== null &&
                item.executedAt >= since,
        ).length;
    }
}
