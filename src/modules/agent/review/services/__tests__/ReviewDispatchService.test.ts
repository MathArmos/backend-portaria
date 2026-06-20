import ReviewDispatchService from '../ReviewDispatchService';
import { ReviewJobData } from '../../../../../lib/queues/ReviewQueue';

jest.mock('../../../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import logger from '../../../../../lib/logger';

type EscalationScenario = 'RESOLVED' | 'IN_PROGRESS' | 'PENDING' | 'EXPIRED' | 'MISSING';

function makeEscalation(status: string) {
  return {
    id: 'esc-1',
    tenantId: 'tenant-test',
    sessionId: 's1',
    residentId: 'r1',
    reason: 'HIGH_FRUSTRATION' as const,
    contextSummary: '',
    status,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function makeService(
  sendTemplateResult: boolean,
  escalationScenario: EscalationScenario = 'RESOLVED',
) {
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

  const escalationGateway = {
    findById:
      escalationScenario === 'MISSING'
        ? jest.fn().mockRejectedValue(new Error('Escalation not found'))
        : jest.fn().mockResolvedValue(makeEscalation(escalationScenario)),
    create: jest.fn(),
    findBySessionId: jest.fn(),
    addReview: jest.fn(),
  };

  const service = new ReviewDispatchService(
    metaSenderService as any,
    sessionService as any,
    escalationGateway as any,
  );

  return { service, metaSenderService, sessionService, escalationGateway };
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
    expect(sessionService.updateStatus).toHaveBeenCalledWith(
      's1',
      'tenant-test',
      'AWAITING_FOLLOWUP',
    );
  });

  it('[RD-02] sendTemplate → false → does NOT change session status, logs a warning', async () => {
    const { service, metaSenderService, sessionService } = makeService(false);

    await service.dispatch(job);

    expect(metaSenderService.sendTemplate).toHaveBeenCalledTimes(1);
    expect(sessionService.updateStatus).not.toHaveBeenCalled();
    expect(logger.warn as jest.Mock).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 's1' }),
      expect.stringContaining('not delivered'),
    );
  });
});

describe('ReviewDispatchService.dispatch — ERL-03 escalation guard', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([['IN_PROGRESS'], ['PENDING'], ['EXPIRED']])(
    '[RD-03] escalation status %s → no send + session untouched + warns',
    async (status) => {
      const { service, metaSenderService, sessionService } = makeService(
        true,
        status as EscalationScenario,
      );

      await service.dispatch(job);

      expect(metaSenderService.sendTemplate).not.toHaveBeenCalled();
      expect(sessionService.updateStatus).not.toHaveBeenCalled();
      expect(logger.warn as jest.Mock).toHaveBeenCalledWith(
        expect.objectContaining({ escalationId: 'esc-1', status }),
        expect.stringContaining('not RESOLVED'),
      );
    },
  );

  it('[RD-04] escalation missing → no send + session untouched + warns', async () => {
    const { service, metaSenderService, sessionService } = makeService(true, 'MISSING');

    await service.dispatch(job);

    expect(metaSenderService.sendTemplate).not.toHaveBeenCalled();
    expect(sessionService.updateStatus).not.toHaveBeenCalled();
    expect(logger.warn as jest.Mock).toHaveBeenCalledWith(
      expect.objectContaining({ escalationId: 'esc-1' }),
      expect.stringContaining('not found'),
    );
  });
});
