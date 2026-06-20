import { Action, CreateActionDTO, ActionType, ActionStatus } from '../models/Action';

export interface IActionRepository {
  create(data: CreateActionDTO): Promise<Action>;
  findById(id: string): Promise<Action | null>;
  findBySessionId(sessionId: string): Promise<Action[]>;
  findAll(tenantId: string): Promise<Action[]>;
  markAsExecuted(id: string, result: Record<string, unknown>): Promise<Action>;
  markAsFailed(id: string, result?: Record<string, unknown>): Promise<Action>;
  countByTypeAndStatus(
    tenantId: string,
    type: ActionType,
    status: ActionStatus,
    since: Date,
  ): Promise<number>;
}
