export type ActionType =
    | 'REGISTER_ACCESS'
    | 'REGISTER_FREQUENT_VISITOR'
    | 'OPEN_TICKET'
    | 'ESCALATE_TO_OPERATOR'
    | 'SEND_HSM_TEMPLATE';

export type ActionStatus = 'PENDING' | 'EXECUTED' | 'FAILED';

export interface Action {
    id: string;
    tenantId: string;
    sessionId: string;
    type: ActionType;
    payload: Record<string, unknown>;
    result: Record<string, unknown> | null;
    status: ActionStatus;
    executedAt: Date | null;
    createdAt: Date;
}

export type CreateActionDTO = Pick<Action, 'tenantId' | 'sessionId' | 'type' | 'payload' | 'status' | 'result' | 'executedAt'>;
export type UpdateActionDTO = { result?: Record<string, unknown> };