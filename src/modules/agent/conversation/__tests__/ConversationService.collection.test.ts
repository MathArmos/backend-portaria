import ConversationService from '../services/ConversationService';
import { MessageSequence } from '../../models/AgentDTOs';
import { DEFAULT_PROCEDURES } from '../../../condominium/services/CondominiumRulesService';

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
      findByPhone: jest
        .fn()
        .mockResolvedValue({ id: 'r1', name: 'Ana', apartmentId: 'apt-1', condominiumId: 'c1' }),
    },
    condominiumService: {
      findById: jest.fn().mockResolvedValue({
        id: 'c1',
        name: 'Cond. Teste',
        personalityJson: null,
        situatorAccountId: null,
      }),
    },
    condominiumRulesService: {
      findByCondominiumId: jest.fn().mockRejectedValue(new Error('not configured')),
      buildProceduresForPrompt: jest.fn().mockResolvedValue(DEFAULT_PROCEDURES),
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
    apartmentRepository: {
      findById: jest.fn().mockResolvedValue({
        id: 'apt-1',
        tenantId: 'tenant-test',
        condominiumId: 'c1',
        identifier: '101',
        block: null,
        floor: null,
        type: 'APARTMENT',
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    },
    redis: {
      set: jest.fn().mockResolvedValue('OK'),
      get: jest.fn().mockResolvedValue(null),
      del: jest.fn().mockResolvedValue(1),
      exists: jest.fn().mockResolvedValue(0),
      incr: jest.fn().mockResolvedValue(1),
      expire: jest.fn().mockResolvedValue(1),
    },
    whatsAppQueue: {
      add: jest.fn().mockResolvedValue(undefined),
    },
    markerStore: {
      setIfAbsent: jest.fn().mockResolvedValue(true),
      incrWithTtl: jest.fn().mockResolvedValue(1),
      exists: jest.fn().mockResolvedValue(false),
      delete: jest.fn().mockResolvedValue(undefined),
    },
    stateStore: {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
      exists: jest.fn().mockResolvedValue(false),
    },
    ...overrides,
  };

  const service = new ConversationService(
    mocks.residentService as any,
    mocks.condominiumService as any,
    mocks.condominiumRulesService as any,
    mocks.sessionService as any,
    mocks.messageService as any,
    mocks.metaSenderService as any,
    mocks.systemPromptBuilder as any,
    mocks.llmService as any,
    mocks.toolExecutorService as any,
    mocks.escalationService as any,
    mocks.messageDispatcherService as any,
    mocks.syndicService as any,
    mocks.apartmentRepository as any,
    mocks.redis as any,
    mocks.whatsAppQueue as any,
    mocks.markerStore as any,
    mocks.stateStore as any,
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

describe('ConversationService — Collection Flow', () => {
  beforeAll(() => {
    process.env.TENANT_ID = 'tenant-test';
  });
  afterAll(() => {
    delete process.env.TENANT_ID;
  });

  it('[COL-T8] bypassLLM: sendText chamado com template; messageService persiste ASSISTANT; step 9 não executado', async () => {
    const { service, mocks } = makeService({
      llmService: {
        chat: jest.fn().mockResolvedValue({
          stopReason: 'tool_use',
          text: null,
          toolCalls: [{ id: 'tc1', name: 'initiateControlRequest', input: {} }],
        }),
      },
      toolExecutorService: {
        execute: jest.fn().mockResolvedValue({
          success: true,
          data: { sent: 'control_template', bypassLLM: true },
        }),
      },
    });

    await service.processMessage(baseJob as any);

    expect(mocks.metaSenderService.sendText).toHaveBeenCalledTimes(1);

    const [, templateText] = (mocks.metaSenderService.sendText as jest.Mock).mock.calls[0];

    expect(templateText).toContain('Preencha os campos abaixo');

    expect(mocks.messageService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'ASSISTANT',
        content: expect.stringContaining('Preencha os campos abaixo'),
      }),
    );

    // Only the initial tool_use call — step 9 bypassed
    expect(mocks.llmService.chat).toHaveBeenCalledTimes(1);
  });

  it('[COL-T9] cancelamento com state ativo — stateStore.delete chamado; sendText com msg de cancelamento; llmService não chamado', async () => {
    const cancelJob = { ...baseJob, text: 'cancela o controle' };

    const { service, mocks } = makeService({
      // T22: collection state lives in stateStore. Active control state present.
      stateStore: {
        get: jest.fn().mockResolvedValue(JSON.stringify({ beneficiaryName: 'Ana' })),
        set: jest.fn().mockResolvedValue(undefined),
        delete: jest.fn().mockResolvedValue(undefined),
        exists: jest.fn().mockResolvedValue(true),
      },
    });

    await service.processMessage(cancelJob as any);

    expect(mocks.stateStore.delete).toHaveBeenCalledWith('tenant-test', 'collection:control:s1');

    expect(mocks.metaSenderService.sendText).toHaveBeenCalledWith(
      cancelJob.from,
      expect.stringContaining('cancelada'),
    );

    expect(mocks.llmService.chat).not.toHaveBeenCalled();
  });

  it('[COL-T10] cancelamento sem state ativo — fluxo normal prossegue; llmService.chat chamado', async () => {
    const cancelJob = { ...baseJob, text: 'cancela' };

    const { service, mocks } = makeService();
    // stateStore.get retorna null por padrão — nenhum state ativo de coleta

    await service.processMessage(cancelJob as any);

    expect(mocks.llmService.chat).toHaveBeenCalled();
  });
});
