export interface Condominium {
    id: string;
    tenantId: string;
    name: string;
    address: string | null;
    situatorAccountId: string | null;
    personalityJson: unknown | null;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateCondominiumDTO = Pick<Condominium, 'tenantId' | 'name'> & {
    active?: boolean;
    address?: string | null;
}
export type UpdateCondominiumDTO = Partial<Pick<Condominium, 'name' | 'address' | 'situatorAccountId' | 'active' | 'personalityJson'>>