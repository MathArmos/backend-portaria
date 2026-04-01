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

export type CreateSessionDTO = Pick<Session, 'tenantId' | 'residentId' | 'phone'>;
export type CreateSessionRepositoryDTO = CreateSessionDTO & { status: SessionStatus };
export type UpdateSessionStatusDTO = Pick<Session, 'status'>;
