import { Action, CreateActionDTO } from '../models/Action';

export interface IActionRepository {
    create(data: CreateActionDTO): Promise<Action>;
    findById(id: string): Promise<Action | null>;
    findBySessionId(sessionId: string): Promise<Action[]>;
    findAll(tenantId: string): Promise<Action[]>;
    markAsExecuted(id: string, result: Record<string, unknown>): Promise<Action>;
    markAsFailed(id: string, result?: Record<string, unknown>): Promise<Action>;
}
