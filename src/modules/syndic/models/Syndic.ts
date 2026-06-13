export type SyndicRole = 'SYNDIC' | 'SUBSYNDIC' | 'COUNCIL_MEMBER';

export interface Syndic {
    id: string;
    tenantId: string;
    condominiumId: string;
    residentId: string | null;
    phoneNumber: string;
    role: SyndicRole;
    mandateStart: Date;
    mandateEnd: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateSyndicDTO = Omit<Syndic, 'id' | 'createdAt' | 'updatedAt'>;

export type CreateSyndicRepositoryDTO = CreateSyndicDTO;

export type UpdateSyndicDTO = Partial<Pick<
    Syndic,
    'role' | 'mandateStart' | 'mandateEnd' | 'residentId' | 'phoneNumber'
>>;
