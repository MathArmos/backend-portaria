import { CreateEscalationRepositoryDTO, CreateReviewDTO, Escalation, EscalationStatus, Review, UpdateEscalationDTO } from "../models/Escalation";

export interface IEscalationRepository {
    create(data: CreateEscalationRepositoryDTO): Promise<Escalation>;
    update(id: string, data: UpdateEscalationDTO): Promise<Escalation>;
    findById(id: string): Promise<Escalation | null>;
    findAll(tenantId: string): Promise<Escalation[]>;
    findByStatus(tenantId: string, status: EscalationStatus): Promise<Escalation[]>;
    findByResidentId(residentId: string): Promise<Escalation[]>;
    findBySessionId(sessionId: string): Promise<Escalation[]>;
    createReview(data: CreateReviewDTO): Promise<Review>;
    findReviewByEscalationId(escalationId: string): Promise<Review | null>;
}
