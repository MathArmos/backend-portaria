export interface Tenant {
    id: string,
    document: string,
    name: string,
    slug: string,
    email: string,
    passwordHash: string,
    active: boolean,
    tokenVersion?: number,
    createdAt: Date,
    updatedAt: Date,
}

export type TenantPublicDTO = Omit<Tenant, 'passwordHash'>
export type CreateTenantDTO = Omit<Tenant, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateTenantDTO = Partial<Pick<Tenant, 'name' | 'email' | 'slug' | 'active'>>
