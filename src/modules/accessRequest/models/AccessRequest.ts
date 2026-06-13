export type AccessRequestType = 'VISITOR' | 'SERVICE_PROVIDER' | 'GUEST_LIST' | 'REAL_ESTATE_AGENT';
export type AccessRequestStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED';

export interface Guest {
    id: string;
    accessRequestId: string;
    name: string;
    document?: string;
    createdAt: Date;
}

export interface AccessRequest {
    id: string;
    tenantId: string;
    residentId: string;
    condominiumId: string;
    actionId?: string;
    type: AccessRequestType;
    scheduledAt: Date;
    scheduledEndAt?: Date;
    allowReentry?: boolean;
    status: AccessRequestStatus;
    situatorRef?: string;
    guests: Guest[];
    createdAt: Date;
    updatedAt: Date;
}

export type CreateGuestDTO = Omit<Guest, 'id' | 'accessRequestId' | 'createdAt'>;

export type CreateAccessRequestDTO = Omit<AccessRequest, 'id' | 'status' | 'situatorRef' | 'guests' | 'createdAt' | 'updatedAt'> & {
    guests: CreateGuestDTO[];
};

export type CreateAccessRequestRepositoryDTO = CreateAccessRequestDTO & {
    status: AccessRequestStatus;
};

export type UpdateAccessRequestDTO = Partial<Pick<AccessRequest, 'status' | 'situatorRef' | 'scheduledAt' | 'scheduledEndAt' | 'allowReentry'>>;
