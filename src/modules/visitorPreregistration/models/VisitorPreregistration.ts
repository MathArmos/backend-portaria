export type VisitorPreregistrationType = 'VISITOR' | 'SERVICE_PROVIDER';

export interface VisitorPreregistration {
    id: string;
    tenantId: string;
    condominiumId: string;
    residentId: string;
    situatorPersonId: number;
    name: string;
    type: VisitorPreregistrationType;
    document?: string;
    phone?: string;
    createdAt: Date;
}

export type CreateVisitorPreregistrationDTO = Omit<VisitorPreregistration, 'id' | 'createdAt'>;
