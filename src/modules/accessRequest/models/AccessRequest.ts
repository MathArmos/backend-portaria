export type AcessRequestType = 'VISITOR' | 'SERVICE_PROVIDER' | 'GUEST_LIST' | 'REAL_ESTATE_AGENT';
export type AcessRequestStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED';

export interface Guest {
    id: string;
    acessRequestId: string;
    name: string;
    document?: string;
    createdAt: Date;
}

export interface AcessRequest {
    id: string;
    tenantId: string;
    residentId: string;
    condominiumId: string;
    actionId?: string;
    type: AcessRequestType;
    scheduledAt: Date;
    scheduledEndAt?: Date;
    allowReentry?: boolean;
    status: AcessRequestStatus;
    situatorRef?: string;
    guests: Guest[];
    createdAt: Date;
    updatedAt: Date;
}

export type CreateGuestDTO = Omit<Guest, 'id' | 'acessRequestId' | 'createdAt'>;

export type CreateAcessRequestDTO = Omit<AcessRequest, 'id' | 'status' | 'situatorRef' | 'guests' | 'createdAt' | 'updatedAt'> & {
    guests: CreateGuestDTO[];
};

export type CreateAcessRequestRepositoryDTO = CreateAcessRequestDTO & {
    status: AcessRequestStatus;
};

export type UpdateAcessRequestDTO = Partial<Pick<AcessRequest, 'status' | 'situatorRef' | 'scheduledAt' | 'scheduledEndAt' | 'allowReentry'>>;