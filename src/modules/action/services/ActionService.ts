import { Action, ActionStatus, CreateActionDTO } from '../models/Action';
import { IActionRepository } from '../repositories/IActionRepository';

class ActionService {

    constructor(private repository: IActionRepository) {}

    async create(data: CreateActionDTO): Promise<Action> {

        return this.repository.create({
            ...data,
            status: 'PENDING' as ActionStatus,
            result: null,
            executedAt: null,
        });
    }

    async findById(id: string): Promise<Action> {

        const action = await this.repository.findById(id);

        if (!action) {
            throw new Error('Action not found.');
        }

        return action;
    }

    async findBySessionId(sessionId: string): Promise<Action[]> {

        const actions = await this.repository.findBySessionId(sessionId);

        return actions.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    }

    async findAll(tenantId: string): Promise<Action[]> {

        return this.repository.findAll(tenantId);
    }

    async markAsExecuted(id: string, result: Record<string, unknown>): Promise<Action> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error('Action not found.');
        }

        return this.repository.markAsExecuted(id, result);
    }

    async markAsFailed(id: string, result?: Record<string, unknown>): Promise<Action> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error('Action not found.');
        }

        return this.repository.markAsFailed(id, result);
    }
}

export default ActionService;
