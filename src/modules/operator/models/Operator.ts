export type OperatorRole = 'OPERATOR' | 'QUALITY';

export interface Operator {
    id: string;
    tenantId: string;
    name: string;
    email: string;
    passwordHash: string;
    phone: string;
    role: OperatorRole;
    active: boolean;
    tokenVersion?: number;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateOperatorDTO = {
    tenantId: string;
    name: string;
    email: string;
    password: string;
    phone: string;
    role?: OperatorRole;
};

export type CreateOperatorRepositoryDTO = Omit<CreateOperatorDTO, 'password'> & {
    passwordHash: string;
};

export type UpdateOperatorDTO = Partial<Pick<Operator, 'name' | 'phone' | 'active' | 'role'>>;
