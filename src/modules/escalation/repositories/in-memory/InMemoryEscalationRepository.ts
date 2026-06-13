import { CreateEscalationRepositoryDTO, CreateReviewDTO, Escalation, EscalationReason, EscalationStatus, Review, UpdateEscalationDTO } from "../../models/Escalation";
import { IEscalationRepository } from "../IEscalationRepository";

class InMemoryEscalationRepository implements IEscalationRepository {

    public storage: Escalation[] = [];
    public reviewStorage: Review[] = [];

    async create(data: CreateEscalationRepositoryDTO): Promise<Escalation> {

        const now = new Date();

        const escalation: Escalation = {
            id: crypto.randomUUID(),
            tenantId: data.tenantId,
            sessionId: data.sessionId,
            residentId: data.residentId,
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

    async findById(id: string, tenantId: string): Promise<Escalation | null> {

        const escalation = this.storage.find((e) => e.id === id && e.tenantId === tenantId);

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

    async findByResidentId(residentId: string, tenantId: string): Promise<Escalation[]> {

        return this.storage.filter((e) => e.residentId === residentId && e.tenantId === tenantId);
    }

    async createReview(data: CreateReviewDTO): Promise<Review> {

        const review: Review = {
            id: crypto.randomUUID(),
            escalationId: data.escalationId,
            rating: data.rating,
            comment: data.comment,
            createdAt: new Date(),
        };

        this.reviewStorage.push(review);

        return review;
    }

    async findReviewByEscalationId(escalationId: string): Promise<Review | null> {

        const review = this.reviewStorage.find((r) => r.escalationId === escalationId);

        return review ?? null;
    }

    async groupByReason(tenantId: string, since: Date): Promise<Array<{ reason: EscalationReason; count: number }>> {

        const counts = new Map<EscalationReason, number>();

        for (const e of this.storage) {

            if (e.tenantId === tenantId && e.createdAt >= since) {
                counts.set(e.reason, (counts.get(e.reason) ?? 0) + 1);
            }
        }

        return Array.from(counts.entries())
            .map(([reason, count]) => ({ reason, count }))
            .sort((a, b) => b.count - a.count);
    }
}

export default InMemoryEscalationRepository;
