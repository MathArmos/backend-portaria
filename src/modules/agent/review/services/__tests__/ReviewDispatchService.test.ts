import ReviewDispatchService from '../ReviewDispatchService';
import { ReviewJobData } from '../../../../../lib/queues/ReviewQueue';

jest.mock('../../../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import logger from '../../../../../lib/logger';

function makeService(sendTemplateResult: boolean) {

  const metaSenderService = {
    sendText: jest.fn().mockResolvedValue(undefined),
    sendTemplate: jest.fn().mockResolvedValue(sendTemplateResult),
    sendReadReceipt: jest.fn().mockResolvedValue(undefined),
    sendTextOrFallback: jest.fn().mockResolvedValue(undefined),
  };

  const sessionService = {
    findOpenByPhone: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue(undefined),
    updateStatus: jest.fn().mockResolvedValue(undefined),
  };

  const service = new ReviewDispatchService(metaSenderService as any, sessionService as any);

  return { service, metaSenderService, sessionService };
}

const job: ReviewJobData = {
  phone: '5511988887777',
  tenantId: 'tenant-test',
  sessionId: 's1',
  escalationId: 'esc-1',
};

describe('ReviewDispatchService.dispatch (RF-2.2)', () => {

  beforeEach(() => jest.clearAllMocks());

  it('[RD-01] sendTemplate → true → flips session to AWAITING_FOLLOWUP', async () => {

    const { service, metaSenderService, sessionService } = makeService(true);

    await service.dispatch(job);

    expect(metaSenderService.sendTemplate).toHaveBeenCalledTimes(1);
    expect(sessionService.updateStatus).toHaveBeenCalledWith('s1', 'tenant-test', 'AWAITING_FOLLOWUP');
  });

  it('[RD-02] sendTemplate → false → does NOT change session status, logs a warning', async () => {

    const { service, metaSenderService, sessionService } = makeService(false);

    await service.dispatch(job);

    expect(metaSenderService.sendTemplate).toHaveBeenCalledTimes(1);
    expect(sessionService.updateStatus).not.toHaveBeenCalled();
    expect((logger.warn as jest.Mock)).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 's1' }),
      expect.stringContaining('not delivered'),
    );
  });
});
