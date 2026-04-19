import ConversationService from '../ConversationService';

jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../../lib/errors/ErrorHandler', () => ({
  ErrorHandler: { handle: jest.fn() },
}));

jest.mock('../../../../lib/queues/ReviewQueue', () => ({
  __esModule: true,
  default: { add: jest.fn().mockResolvedValue(undefined) },
}));

function makeService(overrides: Record<string, any> = {}) {

  const mocks = {
    residentService: {
      findByPhone: jest.fn().mockResolvedValue({ id: 'r1', name: 'Ana', unit: '101', condominiumId: 'c1' }),
    },
    condominiumService: {
      findById: jest.fn().mockResolvedValue({ id: 'c1', name: 'Cond. Teste', personalityJson: null, situatorAccountId: null }),
    },
    condominiumRulesService: {
      findByCondominiumId: jest.fn().mockRejectedValue(new Error('not configured')),
    },
    situatorService: {
      getCondominiumProcedures: jest.fn().mockRejectedValue(new Error('unavailable')),
    },
    sessionService: {
      findOpenByPhone: jest.fn().mockResolvedValue({ id: 's1', status: 'ACTIVE' }),
      create: jest.fn().mockResolvedValue({ id: 's1', status: 'ACTIVE' }),
      updateStatus: jest.fn().mockResolvedValue(undefined),
    },
    messageService: {
      create: jest.fn().mockResolvedValue({ id: 'msg1' }),
      findBySessionId: jest.fn().mockResolvedValue([]),
    },
    metaSenderService: {
      sendText: jest.fn().mockResolvedValue(undefined),
    },
    systemPromptBuilder: {
      build: jest.fn().mockReturnValue('system prompt mock'),
    },
    llmService: {
      chat: jest.fn().mockResolvedValue({
        stopReason: 'end_turn',
        text: '{"messages":[{"text":"Olá!"}],"awaitingConfirmation":false}',
        toolCalls: [],
      }),
    },
    toolExecutorService: {
      execute: jest.fn(),
    },
    escalationService: {
      create: jest.fn().mockResolvedValue({ id: 'esc-1' }),
      findBySessionId: jest.fn().mockResolvedValue([]),
      addReview: jest.fn().mockResolvedValue(undefined),
    },
    messageDispatcherService: {
      dispatch: jest.fn().mockResolvedValue(undefined),
    },
    syndicService: {
      findActiveByPhone: jest.fn().mockResolvedValue([]),
    },
    redis: {
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
      incr: jest.fn().mockResolvedValue(1),
      expire: jest.fn().mockResolvedValue(1),
    },
    whatsAppQueue: {
      add: jest.fn().mockResolvedValue(undefined),
    },
    ...overrides,
  };

  const service = new ConversationService(
    mocks.residentService as any,
    mocks.condominiumService as any,
    mocks.condominiumRulesService as any,
    mocks.situatorService as any,
    mocks.sessionService as any,
    mocks.messageService as any,
    mocks.metaSenderService as any,
    mocks.systemPromptBuilder as any,
    mocks.llmService as any,
    mocks.toolExecutorService as any,
    mocks.escalationService as any,
    mocks.messageDispatcherService as any,
    mocks.syndicService as any,
    mocks.redis as any,
    mocks.whatsAppQueue as any,
  );

  return { service, mocks };
}

const baseJob = {
  from: '5511999',
  wamid: 'wamid-1',
  text: 'Oi portaria',
  type: 'text',
  timestamp: Date.now(),
  phoneNumberId: 'phone-123',
};

describe('ConversationService — Guards', () => {

  beforeAll(() => { process.env.TENANT_ID = 'tenant-test'; });
  afterAll(() => { delete process.env.TENANT_ID; });

  it('[GUARD-01] sessão ESCALATED — retorna sem chamar llmService.chat', async () => {

    const { service, mocks } = makeService({
      sessionService: {
        findOpenByPhone: jest.fn().mockResolvedValue({ id: 's1', status: 'ESCALATED' }),
        create: jest.fn().mockResolvedValue({ id: 's1', status: 'ESCALATED' }),
        updateStatus: jest.fn().mockResolvedValue(undefined),
      },
    });

    await service.processMessage(baseJob as any);

    expect(mocks.llmService.chat).not.toHaveBeenCalled();
    expect(mocks.messageDispatcherService.dispatch).not.toHaveBeenCalled();
  });

  it('[GUARD-02] wamid duplicado — messageService.create lança erro → retorna sem dispatch', async () => {

    const { service, mocks } = makeService({
      messageService: {
        create: jest.fn().mockRejectedValue(new Error('Message with this wamid already exists.')),
        findBySessionId: jest.fn().mockResolvedValue([]),
      },
    });

    await service.processMessage(baseJob as any);

    expect(mocks.llmService.chat).not.toHaveBeenCalled();
  });

  it('[GUARD-03] keyword escalation — "quero falar com atendente" → escalationService.create chamado', async () => {

    const keywordJob = { ...baseJob, text: 'quero falar com atendente' };
    const { service, mocks } = makeService();

    await service.processMessage(keywordJob as any);

    expect(mocks.escalationService.create).toHaveBeenCalledTimes(1);
    expect(mocks.llmService.chat).not.toHaveBeenCalled();
  });

  it('[GUARD-04] redis.set chamado com lockKey, wamid, EX e NX antes do processamento', async () => {

    const { service, mocks } = makeService();

    await service.processMessage(baseJob as any);

    expect(mocks.redis.set).toHaveBeenCalledWith('lock:phone:5511999', 'wamid-1', 'EX', 30, 'NX');
  });

  it('[GUARD-05] redis.del chamado no finally mesmo quando sessionService lança erro', async () => {

    const { service, mocks } = makeService({
      sessionService: {
        findOpenByPhone: jest.fn().mockRejectedValue(new Error('DB down')),
        create: jest.fn(),
        updateStatus: jest.fn(),
      },
    });

    await expect(service.processMessage(baseJob as any)).rejects.toThrow('DB down');

    expect(mocks.redis.del).toHaveBeenCalledWith('lock:phone:5511999');
  });
});
