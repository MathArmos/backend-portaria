export type EscalationReason =
    | 'HIGH_FRUSTRATION'
    | 'CRITICAL_SITUATION'
    | 'OUT_OF_FLOW'
    | 'FRAUD_SUSPICION'
    | 'REQUIRES_APPROVAL';

export type EscalationStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED' | 'EXPIRED';

export interface Escalation {
    id: string;
    tenantId: string;
    sessionId: string;
    residentId: string;
    operatorId?: string;
    reason: EscalationReason;
    contextSummary: string;
    status: EscalationStatus;
    learning?: string;
    resolvedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateEscalationDTO = Omit<Escalation, 'id' | 'status' | 'resolvedAt' | 'createdAt' | 'updatedAt'>;

export type CreateEscalationRepositoryDTO = CreateEscalationDTO & {
    status: EscalationStatus;
};

export type UpdateEscalationDTO = Partial<Pick<Escalation, 'status' | 'operatorId' | 'learning' | 'resolvedAt'>>;

export interface Review {
    id: string;
    escalationId: string;
    rating: number;
    comment?: string;
    createdAt: Date;
}

export type CreateReviewDTO = Pick<Review, 'escalationId' | 'rating'> & {
    comment?: string;
};
