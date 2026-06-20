import MessageService from '../MessageService';
import { config } from '../../../../lib/config';

jest.mock('../../../../lib/config', () => ({
  config: { lgpdRetentionDaysMessages: 90 },
}));

jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../../lib/errors/ErrorHandler', () => ({
  ErrorHandler: { handle: jest.fn() },
}));

describe('MessageService — LGPD', () => {
  let service: MessageService;
  let mockRepo: {
    findByWamid: jest.Mock;
    create: jest.Mock;
    findById: jest.Mock;
    findBySessionId: jest.Mock;
    markAsProcessed: jest.Mock;
    findAll: jest.Mock;
  };

  const baseData = {
    wamid: 'wamid-test-1',
    sessionId: 's1',
    tenantId: 't1',
    role: 'user' as const,
    content: 'Olá',
  };

  beforeEach(() => {
    (config as any).lgpdRetentionDaysMessages = 90;

    mockRepo = {
      findByWamid: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation((data: any) => Promise.resolve({ id: 'msg-1', ...data })),
      findById: jest.fn(),
      findBySessionId: jest.fn(),
      markAsProcessed: jest.fn(),
      findAll: jest.fn(),
    };

    service = new MessageService(mockRepo as any);
  });

  it('[C04-a] create() — retainUntil ~90 dias no futuro (default)', async () => {
    const before = Date.now();

    await service.create(baseData as any);

    const after = Date.now();
    const { retainUntil } = mockRepo.create.mock.calls[0][0];
    const retainMs = retainUntil.getTime();

    expect(retainMs).toBeGreaterThanOrEqual(before + 90 * 86400 * 1000 - 1000);
    expect(retainMs).toBeLessThanOrEqual(after + 90 * 86400 * 1000 + 1000);
  });

  it('[C04-b] create() — lgpdRetentionDaysMessages=30 → retainUntil ~30 dias', async () => {
    (config as any).lgpdRetentionDaysMessages = 30;

    const before = Date.now();

    await service.create(baseData as any);

    const after = Date.now();
    const { retainUntil } = mockRepo.create.mock.calls[0][0];
    const retainMs = retainUntil.getTime();

    expect(retainMs).toBeGreaterThanOrEqual(before + 30 * 86400 * 1000 - 1000);
    expect(retainMs).toBeLessThanOrEqual(after + 30 * 86400 * 1000 + 1000);
  });

  it('[C04-c] create() com wamid duplicado — lança exceção sem chamar repository.create()', async () => {
    mockRepo.findByWamid.mockResolvedValue({ id: 'existing' });

    await expect(service.create(baseData as any)).rejects.toThrow(
      'Message with this wamid already exists.',
    );

    expect(mockRepo.create).not.toHaveBeenCalled();
  });
});
