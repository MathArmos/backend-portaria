export interface Resident {
    id: string;
    tenantId: string;
    condominiumId: string;
    apartmentId: string;
    name: string;
    phone: string;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateResidentDTO = Omit<Resident, 'id' | 'active' | 'createdAt' | 'updatedAt'>;
export type UpdateResidentDTO = Partial<Pick<Resident, 'name' | 'apartmentId' | 'phone' | 'active'>>;