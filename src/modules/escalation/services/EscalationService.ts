import { CreateEscalationDTO, CreateReviewDTO, Escalation, EscalationStatus, Review } from "../models/Escalation";
import { IEscalationRepository } from "../repositories/IEscalationRepository";
import { IEscalationGateway } from "../../../shared/contracts/IEscalationGateway";
import { TenantReferenceValidator } from "../../../shared/validation/TenantReferenceValidator";

class EscalationService implements IEscalationGateway {

    constructor(
        private repository: IEscalationRepository,
        private referenceValidator: TenantReferenceValidator,
    ) { }

    async create(data: CreateEscalationDTO): Promise<Escalation> {

        await this.referenceValidator.assertReferences({ residentId: data.residentId, sessionId: data.sessionId }, data.tenantId);

        return this.repository.create({ ...data, status: 'PENDING' });
    }

    async findById(id: string, tenantId: string): Promise<Escalation> {

        const escalation = await this.repository.findById(id, tenantId);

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

    async findByResidentId(residentId: string, tenantId: string): Promise<Escalation[]> {

        return this.repository.findByResidentId(residentId, tenantId);
    }

    async findBySessionId(sessionId: string): Promise<Escalation[]> {

        return this.repository.findBySessionId(sessionId);
    }

    async activate(id: string, tenantId: string): Promise<Escalation> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error("Escalation not found");
        }

        if (existing.status !== 'PENDING') {
            throw new Error("Only PENDING escalations can be activated");
        }

        return this.repository.update(id, { status: 'IN_PROGRESS' });
    }

    async resolve(id: string, tenantId: string, learning?: string): Promise<Escalation> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error("Escalation not found");
        }

        if (existing.status === 'RESOLVED' || existing.status === 'EXPIRED') {
            throw new Error("RESOLVED or EXPIRED escalations cannot be resolved again");
        }

        return this.repository.update(id, { status: 'RESOLVED', resolvedAt: new Date(), learning });
    }

    async expire(id: string, tenantId: string): Promise<Escalation> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error("Escalation not found");
        }

        if (existing.status === 'RESOLVED' || existing.status === 'EXPIRED') {
            throw new Error("RESOLVED or already EXPIRED escalations cannot be expired");
        }

        return this.repository.update(id, { status: 'EXPIRED' });
    }

    async addReview(data: CreateReviewDTO, tenantId: string): Promise<Review> {

        if (data.rating < 1 || data.rating > 5) {
            throw new Error("Rating must be between 1 and 5");
        }

        const escalation = await this.repository.findById(data.escalationId, tenantId);

        if (!escalation) {
            throw new Error("Escalation not found");
        }

        return this.repository.createReview(data);
    }

    async findReviewByEscalationId(escalationId: string, tenantId: string): Promise<Review> {

        const escalation = await this.repository.findById(escalationId, tenantId);

        if (!escalation) {
            throw new Error("Escalation not found");
        }

        const review = await this.repository.findReviewByEscalationId(escalationId);

        if (!review) {
            throw new Error("Review not found");
        }

        return review;
    }
}

export default EscalationService;
