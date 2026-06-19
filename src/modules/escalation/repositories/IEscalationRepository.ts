import {
  CreateEscalationRepositoryDTO,
  CreateReviewDTO,
  Escalation,
  EscalationReason,
  EscalationStatus,
  Review,
  UpdateEscalationDTO,
} from '../models/Escalation';

export interface IEscalationRepository {
  create(data: CreateEscalationRepositoryDTO): Promise<Escalation>;
  update(id: string, data: UpdateEscalationDTO): Promise<Escalation>;
  findById(id: string, tenantId: string): Promise<Escalation | null>;
  findAll(tenantId: string): Promise<Escalation[]>;
  findByStatus(tenantId: string, status: EscalationStatus): Promise<Escalation[]>;
  findBySessionId(sessionId: string): Promise<Escalation[]>;
  findByResidentId(residentId: string, tenantId: string): Promise<Escalation[]>;
  createReview(data: CreateReviewDTO): Promise<Review>;
  findReviewByEscalationId(escalationId: string): Promise<Review | null>;
  groupByReason(
    tenantId: string,
    since: Date,
  ): Promise<Array<{ reason: EscalationReason; count: number }>>;
}
