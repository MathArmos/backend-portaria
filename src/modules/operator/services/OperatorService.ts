import { CreateOperatorDTO, Operator, UpdateOperatorDTO } from "../models/Operator";
import { IOperatorRepository } from "../repositories/IOperatorRepository";
import { hashPassword, verifyPassword } from '../../../lib/password';

class OperatorService {

    constructor(private repository: IOperatorRepository) { }

    async create(data: CreateOperatorDTO): Promise<Operator> {

        const passwordHash = await hashPassword(data.password);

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

        const shouldBumpToken =
            (data.active !== undefined && data.active !== existing.active) ||
            (data.role !== undefined && data.role !== existing.role);

        return this.repository.update(id, tenantId, data, { bumpTokenVersion: shouldBumpToken });
    }

    async delete(id: string, tenantId: string): Promise<void> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Operator not found');
        }

        await this.repository.delete(id, tenantId);
    }

    async changePassword(id: string, tenantId: string, currentPassword: string, newPassword: string): Promise<void> {

        const operator = await this.repository.findById(id, tenantId);

        if (!operator) {
            throw new Error('Operator not found');
        }

        const valid = await verifyPassword(currentPassword, operator.passwordHash);

        if (!valid) {
            throw new Error('INVALID_CURRENT_PASSWORD');
        }

        if (currentPassword === newPassword) {
            throw new Error('SAME_PASSWORD');
        }

        const newHash = await hashPassword(newPassword);

        await this.repository.updatePasswordAndBumpToken(id, tenantId, newHash);
    }
}

export default OperatorService;
