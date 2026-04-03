export type SessionStatus = 'ACTIVE' | 'ESCALATED' | 'CLOSED' | 'AWAITING_FOLLOWUP';

export interface Session {
    id: string;
    tenantId: string;
    residentId: string | null;
    phone: string;
    status: SessionStatus;
    lastWamid: string | null;
    startedAt: Date;
    closedAt: Date | null;
    updatedAt: Date;
}

export type CreateSessionDTO = Pick<Session, 'tenantId' | 'phone'> & { residentId?: string | null };
export type CreateSessionRepositoryDTO = CreateSessionDTO & { status: SessionStatus };
