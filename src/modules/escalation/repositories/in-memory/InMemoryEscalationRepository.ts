import { CreateEscalationRepositoryDTO, Escalation, EscalationStatus, UpdateEscalationDTO } from "../../models/Escalation";
import { IEscalationRepository } from "../IEscalationRepository";

class InMemoryEscalationRepository implements IEscalationRepository {

    public storage: Escalation[] = [];

    async create(data: CreateEscalationRepositoryDTO): Promise<Escalation> {

        const now = new Date();

        const escalation: Escalation = {
            id: crypto.randomUUID(),
            tenantId: data.tenantId,
            sessionId: data.sessionId,
            operatorId: data.operatorId,
            reason: data.reason,
            contextSummary: data.contextSummary,
            status: data.status,
            learning: data.learning,
            createdAt: now,
            updatedAt: now,
        };

        this.storage.push(escalation);

        return escalation;
    }

    async update(id: string, data: UpdateEscalationDTO): Promise<Escalation> {

        const index = this.storage.findIndex((e) => e.id === id);

        const updated: Escalation = {
            ...this.storage[index],
            ...data,
            updatedAt: new Date(),
        };

        this.storage[index] = updated;

        return updated;
    }

    async findById(id: string): Promise<Escalation | null> {

        const escalation = this.storage.find((e) => e.id === id);

        return escalation ?? null;
    }

    async findAll(tenantId: string): Promise<Escalation[]> {

        return this.storage.filter((e) => e.tenantId === tenantId);
    }

    async findByStatus(tenantId: string, status: EscalationStatus): Promise<Escalation[]> {

        return this.storage.filter((e) => e.tenantId === tenantId && e.status === status);
    }

    async findBySessionId(sessionId: string): Promise<Escalation[]> {

        return this.storage.filter((e) => e.sessionId === sessionId);
    }
}

export default InMemoryEscalationRepository;
