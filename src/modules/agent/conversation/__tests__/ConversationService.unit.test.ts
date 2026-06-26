import ConversationService from '../services/ConversationService';
import { MessageSequence } from '../../models/AgentDTOs';
import { DEFAULT_PROCEDURES } from '../../../condominium/services/CondominiumRulesService';
import logger from '../../../../lib/logger';
import reviewQueue from '../../../../lib/queues/ReviewQueue';
import { LockContentionError } from '../../../../lib/errors/LockContentionError';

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
      sendTextOrFallback: jest.fn().mockResolvedValue(undefined),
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

describe('ConversationService — Dispatch', () => {
  beforeAll(() => {
    process.env.TENANT_ID = 'tenant-test';
  });
  afterAll(() => {
    delete process.env.TENANT_ID;
  });

  it('[DISP-001] MessageSequence com múltiplas mensagens é despachada sem colapso', async () => {
    const splitJson = JSON.stringify({
      messages: [
        { text: 'Olá, Matheus! Vamos solicitar seu controle.' },
        { text: 'Preencha os campos abaixo:' },
        { text: '1. Já possui controle/tag? ...' },
      ],
      awaitingConfirmation: true,
    });

    const { service, mocks } = makeService({
      llmService: {
        chat: jest
          .fn()
          .mockResolvedValueOnce({ stopReason: 'end_turn', text: 'preview', toolCalls: [] })
          .mockResolvedValue({ stopReason: 'end_turn', text: splitJson, toolCalls: [] }),
      },
    });

    await service.processMessage(baseJob as any);

    const dispatchArg = (mocks.messageDispatcherService.dispatch as jest.Mock).mock.calls[0][0];
    const sequence = dispatchArg.sequence as MessageSequence;

    expect(sequence.messages).toHaveLength(3);
    expect(sequence.awaitingConfirmation).toBe(true);
  });

  it('[DISP-002] MessageSequence normal com múltiplas mensagens é preservada intacta', async () => {
    const normalJson = JSON.stringify({
      messages: [{ text: 'Olá, Matheus!' }, { text: 'Como posso ajudá-lo hoje?' }],
      awaitingConfirmation: false,
    });

    const { service, mocks } = makeService({
      llmService: {
        chat: jest
          .fn()
          .mockResolvedValueOnce({ stopReason: 'end_turn', text: 'hello', toolCalls: [] })
          .mockResolvedValue({ stopReason: 'end_turn', text: normalJson, toolCalls: [] }),
      },
    });

    await service.processMessage(baseJob as any);

    const dispatchArg = (mocks.messageDispatcherService.dispatch as jest.Mock).mock.calls[0][0];
    const sequence = dispatchArg.sequence as MessageSequence;

    expect(sequence.messages).toHaveLength(2);
  });
});

describe('ConversationService — Guards', () => {
  beforeAll(() => {
    process.env.TENANT_ID = 'tenant-test';
  });
  afterAll(() => {
    delete process.env.TENANT_ID;
  });

  it('[GUARD-IDEMPOTENT] replied:${wamid} já setado — não redespacha nem reenvia (GR-6)', async () => {
    const { service, mocks } = makeService({
      // T18/T23: replied marker + per-phone lock both live in markerStore.
      // setIfAbsent → true (lock acquired); exists → true (replied marker present).
      markerStore: {
        setIfAbsent: jest.fn().mockResolvedValue(true),
        incrWithTtl: jest.fn().mockResolvedValue(1),
        exists: jest.fn().mockResolvedValue(true),
        delete: jest.fn().mockResolvedValue(undefined),
      },
    });

    await service.processMessage(baseJob as any);

    expect(mocks.markerStore.exists).toHaveBeenCalledWith('tenant-test', 'replied:wamid-1');
    expect(mocks.llmService.chat).not.toHaveBeenCalled();
    expect(mocks.messageDispatcherService.dispatch).not.toHaveBeenCalled();
    expect(mocks.metaSenderService.sendText).not.toHaveBeenCalled();
    expect(mocks.markerStore.delete).toHaveBeenCalledWith('tenant-test', 'lock:phone:5511999');
  });

  it('[GUARD-REQUEUE] lock ocupado, abaixo do limite → reenfileira com delay (GR-7.4)', async () => {
    const { service, mocks } = makeService({
      // T23: lock held (setIfAbsent → false); first requeue (incrWithTtl → 1).
      markerStore: {
        setIfAbsent: jest.fn().mockResolvedValue(false),
        incrWithTtl: jest.fn().mockResolvedValue(1),
        exists: jest.fn().mockResolvedValue(false),
        delete: jest.fn().mockResolvedValue(undefined),
      },
    });

    await service.processMessage(baseJob as any);

    expect(mocks.whatsAppQueue.add).toHaveBeenCalledWith('msg:wamid-1', expect.anything(), {
      delay: 1000,
    });
    expect(mocks.metaSenderService.sendTextOrFallback).not.toHaveBeenCalled();
  });

  it('[GUARD-REQUEUE-CAP] lock ocupado, limite excedido → escala e não reenfileira (GR-7.4)', async () => {
    const { service, mocks } = makeService({
      // T23: lock held (setIfAbsent → false). T18: requeue counter in markerStore.
      markerStore: {
        setIfAbsent: jest.fn().mockResolvedValue(false),
        incrWithTtl: jest.fn().mockResolvedValue(11), // over MAX_REQUEUE_ATTEMPTS (10)
        exists: jest.fn().mockResolvedValue(false),
        delete: jest.fn().mockResolvedValue(undefined),
      },
    });

    await service.processMessage(baseJob as any);

    expect(mocks.whatsAppQueue.add).not.toHaveBeenCalled();
    expect(mocks.markerStore.delete).toHaveBeenCalledWith('tenant-test', 'requeue:wamid-1');
    expect(mocks.metaSenderService.sendTextOrFallback).toHaveBeenCalled(); // escalateFailedJob ran
  });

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

  it('[GUARD-03] keyword escalation — "quero falar com atendente" → escalationService.create chamado, sem review enqueue', async () => {
    const keywordJob = { ...baseJob, text: 'quero falar com atendente' };
    const { service, mocks } = makeService();
    // reviewQueue is non-null under bullmq (test default); GCR-19 made the type nullable.
    (reviewQueue!.add as jest.Mock).mockClear();

    await service.processMessage(keywordJob as any);

    expect(mocks.escalationService.create).toHaveBeenCalledTimes(1);
    expect(mocks.llmService.chat).not.toHaveBeenCalled();
    expect(reviewQueue!.add).not.toHaveBeenCalled();
  });

  it('[GUARD-04] markerStore.setIfAbsent chamado com lockKey e TTL antes do processamento', async () => {
    const { service, mocks } = makeService();

    await service.processMessage(baseJob as any);

    expect(mocks.markerStore.setIfAbsent).toHaveBeenCalledWith(
      'tenant-test',
      'lock:phone:5511999',
      120,
    );
  });

  it('[GUARD-05] markerStore.delete do lock chamado no finally mesmo quando sessionService lança erro', async () => {
    const { service, mocks } = makeService({
      sessionService: {
        findOpenByPhone: jest.fn().mockRejectedValue(new Error('DB down')),
        create: jest.fn(),
        updateStatus: jest.fn(),
      },
    });

    await expect(service.processMessage(baseJob as any)).rejects.toThrow('DB down');

    expect(mocks.markerStore.delete).toHaveBeenCalledWith('tenant-test', 'lock:phone:5511999');
  });

  it('[GUARD-LOCK-CONTENTION] lock disputado (setIfAbsent false) → não processa, reenfileira com delay', async () => {
    const { service, mocks } = makeService({
      markerStore: {
        setIfAbsent: jest.fn().mockResolvedValue(false), // another worker holds the lock
        incrWithTtl: jest.fn().mockResolvedValue(1),
        exists: jest.fn().mockResolvedValue(false),
        delete: jest.fn().mockResolvedValue(undefined),
      },
    });

    await service.processMessage(baseJob as any);

    // Serialized: the contending job is requeued, not processed.
    expect(mocks.llmService.chat).not.toHaveBeenCalled();
    expect(mocks.messageDispatcherService.dispatch).not.toHaveBeenCalled();
    expect(mocks.whatsAppQueue.add).toHaveBeenCalledWith('msg:wamid-1', expect.anything(), {
      delay: 1000,
    });
  });

  it('[GUARD-LOCK-CONTENTION-PUBSUB] lock disputado sem queue (pubsub) → lança LockContentionError para reentrega via push (GCR-19)', async () => {
    const { service, mocks } = makeService({
      whatsAppQueue: null, // pubsub: no BullMQ queue to re-add to
      markerStore: {
        setIfAbsent: jest.fn().mockResolvedValue(false), // another worker holds the lock
        incrWithTtl: jest.fn().mockResolvedValue(1),
        exists: jest.fn().mockResolvedValue(false),
        delete: jest.fn().mockResolvedValue(undefined),
      },
    });

    await expect(service.processMessage(baseJob as any)).rejects.toBeInstanceOf(LockContentionError);

    // Not processed; the push route maps the throw to a 429 redelivery.
    expect(mocks.llmService.chat).not.toHaveBeenCalled();
    expect(mocks.messageDispatcherService.dispatch).not.toHaveBeenCalled();
  });
});

describe('ConversationService — AWAITING_FOLLOWUP expiry (RF-1)', () => {
  beforeAll(() => {
    process.env.TENANT_ID = 'tenant-test';
  });
  afterAll(() => {
    delete process.env.TENANT_ID;
    delete process.env.REVIEW_RESPONSE_WINDOW_HOURS;
  });

  it('[RF1-01] sessão AWAITING_FOLLOWUP fora da janela → fecha, limpa attempts, cria sessão nova e processa normal (sem "1 a 5")', async () => {
    const staleSession = {
      id: 's1',
      status: 'AWAITING_FOLLOWUP',
      updatedAt: new Date(Date.now() - 48 * 3600 * 1000), // 48h ago, well past 24h window
    };

    const { service, mocks } = makeService({
      sessionService: {
        findOpenByPhone: jest.fn().mockResolvedValue(staleSession),
        create: jest.fn().mockResolvedValue({ id: 's2', status: 'ACTIVE', updatedAt: new Date() }),
        updateStatus: jest.fn().mockResolvedValue(undefined),
      },
    });

    await service.processMessage(baseJob as any);

    // Stale session closed + attempts counter dropped
    expect(mocks.sessionService.updateStatus).toHaveBeenCalledWith('s1', 'tenant-test', 'CLOSED');
    expect(mocks.stateStore.delete).toHaveBeenCalledWith('tenant-test', 'review:attempts:s1');
    // Fresh session created
    expect(mocks.sessionService.create).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-test', phone: baseJob.from }),
    );
    // Fell through to normal processing — never asked for a 1–5 rating
    expect(mocks.metaSenderService.sendText).not.toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining('1 a 5'),
    );
    expect(mocks.messageDispatcherService.dispatch).toHaveBeenCalled();
  });

  it('[RF1-02] sessão AWAITING_FOLLOWUP dentro da janela → roteia para handleReviewResponse (pede "1 a 5"), não processa como nova', async () => {
    const freshSession = {
      id: 's1',
      status: 'AWAITING_FOLLOWUP',
      updatedAt: new Date(Date.now() - 1 * 3600 * 1000), // 1h ago, within 24h window
    };

    const { service, mocks } = makeService({
      sessionService: {
        findOpenByPhone: jest.fn().mockResolvedValue(freshSession),
        create: jest.fn().mockResolvedValue({ id: 's2', status: 'ACTIVE', updatedAt: new Date() }),
        updateStatus: jest.fn().mockResolvedValue(undefined),
      },
    });

    // baseJob.text = 'Oi portaria' (non-numeric) → review handler asks to retry with 1–5
    await service.processMessage(baseJob as any);

    expect(mocks.metaSenderService.sendText).toHaveBeenCalledWith(
      baseJob.from,
      'Por favor, responda com um número de 1 a 5.',
    );
    expect(mocks.llmService.chat).not.toHaveBeenCalled();
    expect(mocks.sessionService.create).not.toHaveBeenCalled();
  });
});

describe('ConversationService — silent-drop observability (RF-3)', () => {
  beforeAll(() => {
    process.env.TENANT_ID = 'tenant-test';
  });
  afterAll(() => {
    delete process.env.TENANT_ID;
  });
  beforeEach(() => {
    (logger.info as jest.Mock).mockClear();
  });

  it('[RF3-01] sessão ESCALATED → loga drop distinto com reason/sessionId/phone mascarado', async () => {
    const { service, mocks } = makeService({
      sessionService: {
        findOpenByPhone: jest.fn().mockResolvedValue({ id: 's-esc', status: 'ESCALATED' }),
        create: jest.fn().mockResolvedValue({ id: 's-esc', status: 'ESCALATED' }),
        updateStatus: jest.fn().mockResolvedValue(undefined),
      },
    });

    await service.processMessage(baseJob as any);

    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 's-esc',
        reason: 'session_escalated',
        phone: expect.stringContaining('****'),
      }),
      expect.stringContaining('human operator control'),
    );
    // Still a silent drop to the user — no LLM, no dispatch.
    expect(mocks.llmService.chat).not.toHaveBeenCalled();
    expect(mocks.messageDispatcherService.dispatch).not.toHaveBeenCalled();
  });
});

describe('ConversationService — escalateFailedJob', () => {
  const failedJob = {
    tenantId: 'tenant-test',
    from: '5511999',
    wamid: 'wamid-fail-1',
    type: 'text',
    timestamp: '1234567890',
    phoneNumberId: 'phone-123',
  };

  it('[EFJ-001] com sessão aberta → cria escalation e envia reassurance', async () => {
    const { service, mocks } = makeService();

    await service.escalateFailedJob(failedJob as any);

    expect(mocks.escalationService.create).toHaveBeenCalled();
    expect(mocks.metaSenderService.sendTextOrFallback).toHaveBeenCalledWith(
      failedJob.from,
      expect.any(String),
      mocks.stateStore,
      'tenant-test',
    );
  });

  it('[EFJ-002] sem sessão aberta → não cria escalation, apenas envia reassurance', async () => {
    const { service, mocks } = makeService({
      sessionService: {
        findOpenByPhone: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(undefined),
        updateStatus: jest.fn().mockResolvedValue(undefined),
      },
    });

    await service.escalateFailedJob(failedJob as any);

    expect(mocks.escalationService.create).not.toHaveBeenCalled();
    expect(mocks.metaSenderService.sendTextOrFallback).toHaveBeenCalledWith(
      failedJob.from,
      expect.any(String),
      mocks.stateStore,
      'tenant-test',
    );
  });

  it('[EFJ-003] erro interno em findOpenByPhone → nunca lança e ainda envia reassurance', async () => {
    const { service, mocks } = makeService({
      sessionService: {
        findOpenByPhone: jest.fn().mockRejectedValue(new Error('DB down')),
        create: jest.fn().mockResolvedValue(undefined),
        updateStatus: jest.fn().mockResolvedValue(undefined),
      },
    });

    await expect(service.escalateFailedJob(failedJob as any)).resolves.toBeUndefined();

    expect(mocks.metaSenderService.sendTextOrFallback).toHaveBeenCalledWith(
      failedJob.from,
      expect.any(String),
      mocks.stateStore,
      'tenant-test',
    );
  });
});
