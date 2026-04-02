import { CreateEscalationRepositoryDTO, CreateReviewDTO, Escalation, EscalationStatus, Review, UpdateEscalationDTO } from "../../models/Escalation";
import { IEscalationRepository } from "../IEscalationRepository";

class InMemoryEscalationRepository implements IEscalationRepository {

    public storage: Escalation[] = [];
    public reviewStorage: Review[] = [];

    async create(data: CreateEscalationRepositoryDTO): Promise<Escalation> {

        const now = new Date();

        const escalation: Escalation = {
            id: crypto.randomUUID(),
            tenantId: data.tenantId,
            condominiumId: data.condominiumId,
            residentId: data.residentId,
            sessionId: data.sessionId,
            trigger: data.trigger,
            reason: data.reason,
            status: data.status,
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

    async findByResidentId(residentId: string): Promise<Escalation[]> {

        return this.storage.filter((e) => e.residentId === residentId);
    }

    async findBySessionId(sessionId: string): Promise<Escalation[]> {

        return this.storage.filter((e) => e.sessionId === sessionId);
    }

    async createReview(data: CreateReviewDTO): Promise<Review> {

        const review: Review = {
            id: crypto.randomUUID(),
            tenantId: data.tenantId,
            residentId: data.residentId,
            sessionId: data.sessionId,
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
}

export default InMemoryEscalationRepository;
