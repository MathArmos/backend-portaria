import { CreateEscalationDTO, Escalation, EscalationStatus } from "../models/Escalation";
import { IEscalationRepository } from "../repositories/IEscalationRepository";

class EscalationService {

    constructor(private repository: IEscalationRepository) { }

    async create(data: CreateEscalationDTO): Promise<Escalation> {

        return this.repository.create({ ...data, status: 'PENDING' });
    }

    async findById(id: string): Promise<Escalation> {

        const escalation = await this.repository.findById(id);

        if (!escalation) {
            throw new Error("Escalation not found");
        }

        return escalation;
    }

    async findAll(tenantId: string, status?: EscalationStatus): Promise<Escalation[]> {

        if (status) {
            return this.repository.findByStatus(tenantId, status);
        }

        return this.repository.findAll(tenantId);
    }

    async findBySessionId(sessionId: string): Promise<Escalation[]> {

        return this.repository.findBySessionId(sessionId);
    }

    async assignOperator(id: string, operatorId: string): Promise<Escalation> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error("Escalation not found");
        }

        if (existing.status !== 'PENDING') {
            throw new Error("Only PENDING escalations can be assigned to an operator");
        }

        return this.repository.update(id, { operatorId, status: 'IN_PROGRESS' });
    }

    async resolve(id: string, learning?: string): Promise<Escalation> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error("Escalation not found");
        }

        if (existing.status === 'RESOLVED' || existing.status === 'EXPIRED') {
            throw new Error("RESOLVED or EXPIRED escalations cannot be resolved again");
        }

        return this.repository.update(id, { status: 'RESOLVED', resolvedAt: new Date(), learning });
    }

    async expire(id: string): Promise<Escalation> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error("Escalation not found");
        }

        if (existing.status === 'RESOLVED' || existing.status === 'EXPIRED') {
            throw new Error("RESOLVED or already EXPIRED escalations cannot be expired");
        }

        return this.repository.update(id, { status: 'EXPIRED' });
    }
}

export default EscalationService;
