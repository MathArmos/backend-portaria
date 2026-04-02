export type EscalationTrigger = 'KEYWORD' | 'AUTO' | 'AGENT';
export type EscalationStatus = 'PENDING' | 'ACTIVE' | 'RESOLVED' | 'EXPIRED';

export interface Escalation {
    id: string;
    tenantId: string;
    condominiumId: string;
    residentId: string;
    sessionId: string;
    trigger: EscalationTrigger;
    reason: string;
    status: EscalationStatus;
    resolvedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface Review {
    id: string;
    tenantId: string;
    residentId: string;
    sessionId: string;
    escalationId?: string;
    rating: number;
    comment?: string;
    createdAt: Date;
}

export type CreateEscalationDTO = Omit<Escalation, 'id' | 'status' | 'resolvedAt' | 'createdAt' | 'updatedAt'>;

export type CreateEscalationRepositoryDTO = CreateEscalationDTO & {
    status: EscalationStatus;
};

export type UpdateEscalationDTO = Partial<Pick<Escalation, 'status' | 'resolvedAt'>>;

export type CreateReviewDTO = Omit<Review, 'id' | 'createdAt'>;
