import { IMessageSender } from '../../../../shared/contracts/IMessageSender';
import { ISessionGateway } from '../../../../shared/contracts/ISessionGateway';
import { ReviewJobData } from '../../../../lib/queues/ReviewQueue';

class ReviewDispatchService {

  constructor(
    private metaSenderService: IMessageSender,
    private sessionService: ISessionGateway,
  ) {}

  async dispatch(job: ReviewJobData): Promise<void> {

    const templateName = process.env.META_TEMPLATE_REVIEW ?? 'guardian_review';
    const languageCode = process.env.META_TEMPLATE_LANGUAGE ?? 'pt_BR';

    await this.metaSenderService.sendTemplate(job.phone, templateName, languageCode);

    await this.sessionService.updateStatus(job.sessionId, job.tenantId, 'AWAITING_FOLLOWUP');
  }
}

export default ReviewDispatchService;
