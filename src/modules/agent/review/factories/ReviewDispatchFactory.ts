import MetaSenderService from '../../../whatsapp/services/MetaSenderService';
import { sessionService } from '../../../session/factories/SessionFactory';
import { escalationService } from '../../../escalation/factories/EscalationFactory';
import ReviewDispatchService from '../services/ReviewDispatchService';

const metaSenderService = new MetaSenderService();

const reviewDispatchService = new ReviewDispatchService(
  metaSenderService,
  sessionService,
  escalationService,
);

export { reviewDispatchService };
