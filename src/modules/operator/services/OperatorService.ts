import bcrypt from 'bcrypt';
import { CreateOperatorDTO, Operator, UpdateOperatorDTO } from "../models/Operator";
import { IOperatorRepository } from "../repositories/IOperatorRepository";

class OperatorService {

    constructor(private repository: IOperatorRepository) { }

    async create(data: CreateOperatorDTO): Promise<Operator> {

        const passwordHash = await bcrypt.hash(data.password, parseInt(process.env.BCRYPT_ROUNDS ?? '12', 10));

        const { password, ...rest } = data;

        return this.repository.create({ ...rest, passwordHash });
    }

    async findById(id: string, tenantId: string): Promise<Operator> {

        const operator = await this.repository.findById(id, tenantId);

        if (!operator) {
            throw new Error('Operator not found');
        }

        return operator;
    }

    async findAll(tenantId: string): Promise<Operator[]> {

        return this.repository.findAll(tenantId);
    }

    async update(id: string, tenantId: string, data: UpdateOperatorDTO): Promise<Operator> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Operator not found');
        }

        return this.repository.update(id, tenantId, data);
    }

    async delete(id: string, tenantId: string): Promise<void> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Operator not found');
        }

        await this.repository.delete(id, tenantId);
    }
}

export default OperatorService;
