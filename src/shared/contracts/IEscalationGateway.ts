import type {
  Escalation,
  CreateEscalationDTO,
  CreateReviewDTO,
  Review,
} from '../../modules/escalation/models/Escalation';

export interface IEscalationGateway {
  findById(id: string, tenantId: string): Promise<Escalation>;
  create(data: CreateEscalationDTO): Promise<Escalation>;
  findBySessionId(sessionId: string): Promise<Escalation[]>;
  addReview(data: CreateReviewDTO, tenantId: string): Promise<Review>;
}
