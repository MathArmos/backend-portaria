import { CreateOperatorRepositoryDTO, Operator, UpdateOperatorDTO } from "../models/Operator";

export interface IOperatorRepository {
    create(data: CreateOperatorRepositoryDTO): Promise<Operator>;
    findById(id: string, tenantId: string): Promise<Operator | null>;
    findByEmail(email: string, tenantId: string): Promise<Operator | null>;
    findAll(tenantId: string): Promise<Operator[]>;
    update(id: string, data: UpdateOperatorDTO): Promise<Operator>;
    delete(id: string): Promise<void>;
}
