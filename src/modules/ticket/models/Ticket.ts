export type TicketType = 'FAULTY_TAG' | 'FAULTY_GATE' | 'BLOCKED_ACCESS' | 'EMERGENCY' | 'OTHER';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CANCELLED';

export interface Ticket {
    id: string;
    tenantId: string;
    condominiumId: string;
    residentId: string;
    sessionId: string;
    type: TicketType;
    description: string;
    status: TicketStatus;
    resolution?: string;
    openedAt: Date;
    resolvedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateTicketDTO = Omit<Ticket, 'id' | 'status' | 'resolution' | 'resolvedAt' | 'openedAt' | 'createdAt' | 'updatedAt'>;

export type CreateTicketRepositoryDTO = CreateTicketDTO & {
    status: TicketStatus;
};

export type UpdateTicketDTO = Partial<Pick<Ticket, 'status' | 'resolution' | 'resolvedAt'>>;
