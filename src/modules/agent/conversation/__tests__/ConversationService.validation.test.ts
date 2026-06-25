import ConversationService from '../services/ConversationService';
import { DEFAULT_FORMAL } from '../../../../shared/contracts/PersonalityProfile';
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
      findById: jest.fn().mockResolvedValue({ id: 'c1', personalityJson: null }),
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
  text: 'Oi',
  type: 'text',
  timestamp: Date.now(),
  phoneNumberId: 'phone-123',
};

describe('resolvePersonality', () => {
  beforeAll(() => {
    process.env.TENANT_ID = 'tenant-test';
  });
  afterAll(() => {
    delete process.env.TENANT_ID;
  });

  it('[PERSONALITY-01] personalityJson válido com todos os 6 campos → usa objeto fornecido', async () => {
    const customPersonality = {
      agentName: 'Sofia',
      tone: 'friendly',
      useEmojis: true,
      typingSpeedCps: 30,
      askBeforeAnswering: true,
      maxMessagesPerResponse: 4,
    };

    const { service, mocks } = makeService({
      condominiumService: {
        findById: jest.fn().mockResolvedValue({ id: 'c1', personalityJson: customPersonality }),
      },
    });

    await service.processMessage(baseJob as any);

    const [, , , , personalityArg] = mocks.systemPromptBuilder.build.mock.calls[0];

    expect(personalityArg).toEqual(customPersonality);
  });

  it('[PERSONALITY-02] personalityJson com campo obrigatório ausente → usa DEFAULT_FORMAL', async () => {
    const { service, mocks } = makeService({
      condominiumService: {
        findById: jest.fn().mockResolvedValue({
          id: 'c1',
          personalityJson: {
            agentName: 'Sofia',
            useEmojis: true,
            typingSpeedCps: 30,
            askBeforeAnswering: true,
            maxMessagesPerResponse: 4,
          },
        }),
      },
    });

    await service.processMessage(baseJob as any);

    const [, , , , personalityArg] = mocks.systemPromptBuilder.build.mock.calls[0];

    expect(personalityArg).toEqual(DEFAULT_FORMAL);
  });

  it('[PERSONALITY-03] personalityJson é null → usa DEFAULT_FORMAL', async () => {
    const { service, mocks } = makeService({
      condominiumService: {
        findById: jest.fn().mockResolvedValue({ id: 'c1', personalityJson: null }),
      },
    });

    await service.processMessage(baseJob as any);

    const [, , , , personalityArg] = mocks.systemPromptBuilder.build.mock.calls[0];

    expect(personalityArg).toEqual(DEFAULT_FORMAL);
  });

  it('[PERSONALITY-04] personalityJson é uma string → usa DEFAULT_FORMAL', async () => {
    const { service, mocks } = makeService({
      condominiumService: {
        findById: jest.fn().mockResolvedValue({ id: 'c1', personalityJson: 'not-an-object' }),
      },
    });

    await service.processMessage(baseJob as any);

    const [, , , , personalityArg] = mocks.systemPromptBuilder.build.mock.calls[0];

    expect(personalityArg).toEqual(DEFAULT_FORMAL);
  });
});

describe('processMessage — mensagem não-text', () => {
  beforeAll(() => {
    process.env.TENANT_ID = 'tenant-test';
  });
  afterAll(() => {
    delete process.env.TENANT_ID;
  });

  it('[NON-TEXT-01] type=image → llmService.chat e messageDispatcherService.dispatch NÃO chamados', async () => {
    const { service, mocks } = makeService();
    const imageJob = { ...baseJob, type: 'image', text: undefined };

    await service.processMessage(imageJob as any);

    expect(mocks.llmService.chat).not.toHaveBeenCalled();
    expect(mocks.messageDispatcherService.dispatch).not.toHaveBeenCalled();
  });

  it('[NON-TEXT-02] type=text com text undefined → llmService.chat NÃO chamado', async () => {
    const { service, mocks } = makeService();
    const noTextJob = { ...baseJob, type: 'text', text: undefined };

    await service.processMessage(noTextJob as any);

    expect(mocks.llmService.chat).not.toHaveBeenCalled();
  });

  it('[NON-TEXT-03] type=text com text="Oi" → llmService.chat chamado', async () => {
    const { service, mocks } = makeService();

    await service.processMessage(baseJob as any);

    expect(mocks.llmService.chat).toHaveBeenCalled();
  });
});

describe('handleReviewResponse', () => {
  beforeAll(() => {
    process.env.TENANT_ID = 'tenant-test';
  });
  afterAll(() => {
    delete process.env.TENANT_ID;
  });

  // updatedAt now → within the RF-1 review window, so messages route to the review handler.
  const awaitingSession = { id: 's1', status: 'AWAITING_FOLLOWUP', updatedAt: new Date() };
  const pendingEscalation = [{ id: 'esc-1', status: 'PENDING', createdAt: new Date() }];

  function makeReviewService(extra: Record<string, any> = {}) {
    return makeService({
      sessionService: {
        findOpenByPhone: jest.fn().mockResolvedValue(awaitingSession),
        create: jest.fn().mockResolvedValue(awaitingSession),
        updateStatus: jest.fn().mockResolvedValue(undefined),
      },
      escalationService: {
        create: jest.fn().mockResolvedValue({ id: 'esc-1' }),
        findBySessionId: jest.fn().mockResolvedValue(pendingEscalation),
        addReview: jest.fn().mockResolvedValue(undefined),
      },
      ...extra,
    });
  }

  it('[REVIEW-01] rating=1 (mínimo) → addReview com rating 1 e sessão fechada', async () => {
    const { service, mocks } = makeReviewService();

    await service.processMessage({ ...baseJob, text: '1' } as any);

    expect(mocks.escalationService.addReview).toHaveBeenCalledWith(
      { escalationId: 'esc-1', rating: 1 },
      'tenant-test',
    );
    expect(mocks.sessionService.updateStatus).toHaveBeenCalledWith('s1', 'tenant-test', 'CLOSED');
  });

  it('[REVIEW-02] rating=5 (máximo) → addReview com rating 5 e sessão fechada', async () => {
    const { service, mocks } = makeReviewService();

    await service.processMessage({ ...baseJob, text: '5' } as any);

    expect(mocks.escalationService.addReview).toHaveBeenCalledWith(
      { escalationId: 'esc-1', rating: 5 },
      'tenant-test',
    );
    expect(mocks.sessionService.updateStatus).toHaveBeenCalledWith('s1', 'tenant-test', 'CLOSED');
  });

  it('[REVIEW-03] rating=3 → sendText contendo "Obrigado pela avaliação"', async () => {
    const { service, mocks } = makeReviewService();

    await service.processMessage({ ...baseJob, text: '3' } as any);

    expect(mocks.metaSenderService.sendText).toHaveBeenCalledWith(
      baseJob.from,
      expect.stringContaining('Obrigado pela avaliação'),
    );
  });

  it('[REVIEW-04] rating inválido "abc" (1ª tentativa) → sendText com "1 a 5"; updateStatus NÃO chamado', async () => {
    const { service, mocks } = makeReviewService();

    await service.processMessage({ ...baseJob, text: 'abc' } as any);

    expect(mocks.metaSenderService.sendText).toHaveBeenCalledWith(
      baseJob.from,
      expect.stringContaining('1 a 5'),
    );
    expect(mocks.sessionService.updateStatus).not.toHaveBeenCalled();
  });

  it('[REVIEW-05] rating inválido "0" (1ª tentativa) → sendText com "1 a 5"; updateStatus NÃO chamado', async () => {
    const { service, mocks } = makeReviewService();

    await service.processMessage({ ...baseJob, text: '0' } as any);

    expect(mocks.metaSenderService.sendText).toHaveBeenCalledWith(
      baseJob.from,
      expect.stringContaining('1 a 5'),
    );
    expect(mocks.sessionService.updateStatus).not.toHaveBeenCalled();
  });

  it('[REVIEW-06] rating inválido "6" (1ª tentativa) → sendText com "1 a 5"; updateStatus NÃO chamado', async () => {
    const { service, mocks } = makeReviewService();

    await service.processMessage({ ...baseJob, text: '6' } as any);

    expect(mocks.metaSenderService.sendText).toHaveBeenCalledWith(
      baseJob.from,
      expect.stringContaining('1 a 5'),
    );
    expect(mocks.sessionService.updateStatus).not.toHaveBeenCalled();
  });

  it('[REVIEW-07] 2ª tentativa inválida "abc" → sessão CLOSED, sendText com "Encerrando", stateStore.delete chamado', async () => {
    const { service, mocks } = makeReviewService({
      // T22: review attempts counter is in stateStore. Prior value '1' → this
      // invalid attempt makes it 2 → triggers the close-out path.
      stateStore: {
        get: jest.fn().mockResolvedValue('1'),
        set: jest.fn().mockResolvedValue(undefined),
        delete: jest.fn().mockResolvedValue(undefined),
        exists: jest.fn().mockResolvedValue(false),
      },
    });

    await service.processMessage({ ...baseJob, text: 'abc' } as any);

    expect(mocks.sessionService.updateStatus).toHaveBeenCalledWith('s1', 'tenant-test', 'CLOSED');
    expect(mocks.metaSenderService.sendText).toHaveBeenCalledWith(
      baseJob.from,
      expect.stringContaining('Encerrando o atendimento'),
    );
    expect(mocks.stateStore.delete).toHaveBeenCalledWith('tenant-test', 'review:attempts:s1');
  });

  it('[REVIEW-08] 2ª tentativa inválida "0" → sessão CLOSED, sendText com "Encerrando", stateStore.delete chamado', async () => {
    const { service, mocks } = makeReviewService({
      // T22: review attempts counter is in stateStore. Prior value '1' → this
      // invalid attempt makes it 2 → triggers the close-out path.
      stateStore: {
        get: jest.fn().mockResolvedValue('1'),
        set: jest.fn().mockResolvedValue(undefined),
        delete: jest.fn().mockResolvedValue(undefined),
        exists: jest.fn().mockResolvedValue(false),
      },
    });

    await service.processMessage({ ...baseJob, text: '0' } as any);

    expect(mocks.sessionService.updateStatus).toHaveBeenCalledWith('s1', 'tenant-test', 'CLOSED');
    expect(mocks.metaSenderService.sendText).toHaveBeenCalledWith(
      baseJob.from,
      expect.stringContaining('Encerrando o atendimento'),
    );
    expect(mocks.stateStore.delete).toHaveBeenCalledWith('tenant-test', 'review:attempts:s1');
  });
});

describe('keyword escalation — cobertura de keywords restantes', () => {
  beforeAll(() => {
    process.env.TENANT_ID = 'tenant-test';
  });
  afterAll(() => {
    delete process.env.TENANT_ID;
  });

  it('[KW-01] "preciso de um humano aqui" → escalationService.create chamado; llmService.chat NÃO chamado', async () => {
    const { service, mocks } = makeService();

    await service.processMessage({ ...baseJob, text: 'preciso de um humano aqui' } as any);

    expect(mocks.escalationService.create).toHaveBeenCalledTimes(1);
    expect(mocks.llmService.chat).not.toHaveBeenCalled();
  });

  it('[KW-02] "quero falar com uma pessoa" → escalationService.create chamado', async () => {
    const { service, mocks } = makeService();

    await service.processMessage({ ...baseJob, text: 'quero falar com uma pessoa' } as any);

    expect(mocks.escalationService.create).toHaveBeenCalledTimes(1);
  });

  it('[KW-03] "pode falar com alguém para mim?" → escalationService.create chamado', async () => {
    const { service, mocks } = makeService();

    await service.processMessage({ ...baseJob, text: 'pode falar com alguém para mim?' } as any);

    expect(mocks.escalationService.create).toHaveBeenCalledTimes(1);
  });

  it('[KW-04] sem keyword → escalationService.create NÃO chamado; llmService.chat chamado', async () => {
    const { service, mocks } = makeService();

    await service.processMessage({
      ...baseJob,
      text: 'Olá, preciso de ajuda com minha encomenda',
    } as any);

    expect(mocks.escalationService.create).not.toHaveBeenCalled();
    expect(mocks.llmService.chat).toHaveBeenCalled();
  });

  it('[KW-05] "HUMANO" (maiúscula) → escalationService.create chamado (case-insensitive)', async () => {
    const { service, mocks } = makeService();

    await service.processMessage({ ...baseJob, text: 'HUMANO' } as any);

    expect(mocks.escalationService.create).toHaveBeenCalledTimes(1);
  });
});
