export interface Operator {
    id: string;
    tenantId: string;
    name: string;
    email: string;
    passwordHash: string;
    phone: string;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateOperatorDTO = {
    tenantId: string;
    name: string;
    email: string;
    password: string;
    phone: string;
};

export type CreateOperatorRepositoryDTO = Omit<CreateOperatorDTO, 'password'> & {
    passwordHash: string;
};

export type UpdateOperatorDTO = Partial<Pick<Operator, 'name' | 'phone' | 'active'>>;
