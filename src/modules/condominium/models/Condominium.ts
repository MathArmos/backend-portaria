export interface Condominium {
    id: string;
    tenantId: string;
    name: string;
    address: string;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateCondominiumDTO = Omit<Condominium, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateCondominiumDTO = Partial<Pick<Condominium, 'name' | 'address'>>