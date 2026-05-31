import type {
  Escalation,
  CreateEscalationDTO,
  CreateReviewDTO,
  Review,
} from '../../modules/escalation/models/Escalation';

export interface IEscalationGateway {
  create(data: CreateEscalationDTO): Promise<Escalation>;
  findBySessionId(sessionId: string): Promise<Escalation[]>;
  addReview(data: CreateReviewDTO, tenantId: string): Promise<Review>;
}
