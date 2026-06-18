import { IMessageSender } from '../../../../shared/contracts/IMessageSender';
import { ISessionGateway } from '../../../../shared/contracts/ISessionGateway';
import { ReviewJobData } from '../../../../lib/queues/ReviewQueue';
import logger from '../../../../lib/logger';

class ReviewDispatchService {

  constructor(
    private metaSenderService: IMessageSender,
    private sessionService: ISessionGateway,
  ) {}

  async dispatch(job: ReviewJobData): Promise<void> {

    const templateName = process.env.META_TEMPLATE_REVIEW ?? 'guardian_review';
    const languageCode = process.env.META_TEMPLATE_LANGUAGE ?? 'pt_BR';

    const sent = await this.metaSenderService.sendTemplate(job.phone, templateName, languageCode);

    // RF-2.2: only flip the session to AWAITING_FOLLOWUP when the review template actually
    // delivered. A swallowed send failure must never trap the session behind an undelivered
    // review request — leave its prior status and surface a distinct warning instead.
    if (!sent) {

      logger.warn(
        { sessionId: job.sessionId, phone: `****${job.phone.slice(-4)}`, templateName },
        '[ReviewDispatch] Review template not delivered — leaving session status unchanged',
      );

      return;
    }

    await this.sessionService.updateStatus(job.sessionId, job.tenantId, 'AWAITING_FOLLOWUP');
  }
}

export default ReviewDispatchService;
