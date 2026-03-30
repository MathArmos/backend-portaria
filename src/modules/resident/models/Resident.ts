export interface Resident {
    id: string;
    tenantId: string;
    condinimiumId: string;
    name: string;
    unit: string;
    phone: string;
    active: string;
    createdAt: Date;
    updateAt: Date;
}

export type CreateResidentDTO = Omit<Resident, 'id' | 'active' | 'createdAt' | 'updateAt'>;
export type UpdateResidentDTO = Partial<Pick<Resident, 'name' | 'unit' | 'phone' | 'active'>>;