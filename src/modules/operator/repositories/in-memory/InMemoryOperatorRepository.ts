import { CreateOperatorRepositoryDTO, Operator, UpdateOperatorDTO } from "../../models/Operator";
import { IOperatorRepository } from "../IOperatorRepository";

class InMemoryOperatorRepository implements IOperatorRepository {

    public storage: Operator[] = [];

    async create(data: CreateOperatorRepositoryDTO): Promise<Operator> {

        const now = new Date();

        const operator: Operator = {
            id: crypto.randomUUID(),
            tenantId: data.tenantId,
            name: data.name,
            email: data.email,
            passwordHash: data.passwordHash,
            phone: data.phone,
            role: data.role ?? 'OPERATOR',
            active: true,
            createdAt: now,
            updatedAt: now,
        };

        this.storage.push(operator);

        return operator;
    }

    async findById(id: string, tenantId: string): Promise<Operator | null> {

        const operator = this.storage.find((o) => o.id === id && o.tenantId === tenantId);

        return operator ?? null;
    }

    async findByEmail(email: string, tenantId: string): Promise<Operator | null> {

        const operator = this.storage.find((o) => o.email === email && o.tenantId === tenantId);

        return operator ?? null;
    }

    async findAll(tenantId: string): Promise<Operator[]> {

        return this.storage.filter((o) => o.tenantId === tenantId);
    }

    async update(id: string, tenantId: string, data: UpdateOperatorDTO, opts?: { bumpTokenVersion?: boolean }): Promise<Operator> {

        const index = this.storage.findIndex((o) => o.id === id && o.tenantId === tenantId);

        if (index === -1) throw new Error('Operator not found');

        const current = this.storage[index];
        const updated: Operator = {
            ...current,
            ...data,
            tokenVersion: opts?.bumpTokenVersion ? (current.tokenVersion ?? 0) + 1 : current.tokenVersion,
            updatedAt: new Date(),
        };

        this.storage[index] = updated;

        return updated;
    }

    async delete(id: string, tenantId: string): Promise<void> {

        const index = this.storage.findIndex((o) => o.id === id && o.tenantId === tenantId);

        if (index !== -1) this.storage.splice(index, 1);
    }

    async updatePasswordAndBumpToken(id: string, tenantId: string, passwordHash: string): Promise<void> {

        const index = this.storage.findIndex((o) => o.id === id && o.tenantId === tenantId);

        if (index === -1) return;

        const current = this.storage[index];
        this.storage[index] = {
            ...current,
            passwordHash,
            tokenVersion: (current.tokenVersion ?? 0) + 1,
            updatedAt: new Date(),
        };
    }
}

export default InMemoryOperatorRepository;

