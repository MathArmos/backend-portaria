/**
 * Pipeline Smoke Test — PROD-SMOKE-01..05 + PROD-EDGE-05 + PROD-EDGE-06
 *
 * Exercises the full path:
 *   HTTP POST /webhook → MetaWebhookService → queue stub →
 *   ConversationService (real) → FakeLLMService → dispatch stub
 *
 * Nothing outside the process is touched:
 *   - Redis: ioredis-mock
 *   - LLM: FakeLLMService (pre-programmed responses)
 *   - Prisma: jest.mock (action.create stub)
 *   - Meta sender: jest.fn() stub
 *   - Situator: SituatorMockRepository
 *   - BullMQ: queue.add stub (directly calls processor)
 *   - fetch / @google/genai: spied / mocked → assert 0 calls
 */

// ── Module-level mocks (hoisted) ─────────────────────────────────────────────

jest.mock('../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../lib/errors/ErrorHandler', () => ({
  ErrorHandler: { handle: jest.fn() },
}));

jest.mock('../lib/queues/ReviewQueue', () => ({
  __esModule: true,
  default: { add: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('../database/prisma', () => ({
  prisma: { action: { create: jest.fn().mockResolvedValue({ id: 'action-1' }) } },
}));

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent: jest.fn() },
  })),
}));

// ── Imports ───────────────────────────────────────────────────────────────────

import crypto from 'crypto';
import request from 'supertest';
import IORedisMock from 'ioredis-mock';

import { buildTestApp } from './helpers/buildTestApp';
import { FakeLLMService } from './helpers/FakeLLMService';
import { seedTwoTenants } from './helpers/seedTwoTenants';

import MetaWebhookController from '../modules/whatsapp/controllers/MetaWebhookController';
import MetaWebhookService from '../modules/whatsapp/services/MetaWebhookService';
import { BullMqPublisher } from '../lib/transport/BullMqPublisher';
import ConversationService from '../modules/agent/conversation/services/ConversationService';
import SystemPromptBuilder from '../modules/agent/prompt/services/SystemPromptBuilder';
import ToolExecutorService from '../modules/agent/tools/services/ToolExecutorService';
import SituatorMockRepository from '../modules/situator/repositories/SituatorMockRepository';

import ResidentService from '../modules/resident/services/ResidentService';
import CondominiumService from '../modules/condominium/services/CondomiumService';
import CondominiumRulesService from '../modules/condominium/services/CondominiumRulesService';
import SessionService from '../modules/session/services/SessionService';
import MessageService from '../modules/message/services/MessageService';

import { InMemoryTenantRepository } from '../modules/tenant/repositories/in-memory/InMemoryTenantRepository';
import InMemoryCondominiumRepository from '../modules/condominium/repositories/in-memory/InMemoryCondominiumRepository';
import InMemoryCondominiumRulesRepository from '../modules/condominium/repositories/in-memory/InMemoryCondominiumRulesRepository';
import InMemoryResidentRepository from '../modules/resident/repositories/in-memory/InMemoryResidentRepository';
import InMemoryOperatorRepository from '../modules/operator/repositories/in-memory/InMemoryOperatorRepository';
import { InMemorySessionRepository } from '../modules/session/repositories/in-memory/InMemorySessionRepository';
import { InMemoryMessageRepository } from '../modules/message/repositories/in-memory/InMemoryMessageRepository';
import { InMemoryFrequentVisitorRepository } from '../modules/frequent-visitor/repositories/in-memory/InMemoryFrequentVisitorRepository';
import InMemoryEscalationRepository from '../modules/escalation/repositories/in-memory/InMemoryEscalationRepository';
import { InMemoryApartmentRepository } from '../modules/apartment/repositories/in-memory/InMemoryApartmentRepository';

import FrequentVisitorService from '../modules/frequent-visitor/services/FrequentVisitorService';
import EscalationService from '../modules/escalation/services/EscalationService';

import { WhatsAppJobData } from '../lib/queues/WhatsAppQueue';
import { LLMResponse } from '../modules/agent/models/AgentDTOs';

// ── Constants ─────────────────────────────────────────────────────────────────

const SECRET = 'smoketest-secret-32chars-xxxxxxxxx';
const PHONE_NUMBER_ID = 'smoke-phone-id-001';
const FALLBACK_MESSAGE =
  'Não consegui completar sua solicitação. Um atendente irá lhe ajudar em breve.';

// ── LLM response helpers ──────────────────────────────────────────────────────

const textThenStructured = (text: string): LLMResponse[] => [
  { stopReason: 'end_turn', text, toolCalls: [] },
  {
    stopReason: 'end_turn',
    text: JSON.stringify({ messages: [{ text }], awaitingConfirmation: false }),
    toolCalls: [],
  },
];

const toolThenTextThenStructured = (finalText: string): LLMResponse[] => [
  {
    stopReason: 'tool_use',
    text: null,
    toolCalls: [
      {
        id: 'tc-smoke-001',
        name: 'registerAccess',
        input: { visitorType: 'VISITOR', visitorName: 'João Silva', unit: '101' },
      },
    ],
  },
  { stopReason: 'end_turn', text: finalText, toolCalls: [] },
  {
    stopReason: 'end_turn',
    text: JSON.stringify({ messages: [{ text: finalText }], awaitingConfirmation: false }),
    toolCalls: [],
  },
];

// ── Payload + HMAC helper ─────────────────────────────────────────────────────

let wamidSeq = 0;

function makeWebhookPayload(from: string, wamid?: string): { body: object; sig: string } {
  wamidSeq += 1;
  const id = wamid ?? `wamid-smoke-${wamidSeq}-${Math.random().toString(36).slice(2)}`;

  const body = {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'entry-smoke',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: {
                display_phone_number: '5500000000000',
                phone_number_id: PHONE_NUMBER_ID,
              },
              messages: [
                {
                  id,
                  from,
                  type: 'text',
                  timestamp: '1700000000',
                  text: { body: 'Olá, preciso registrar uma visita' },
                },
              ],
            },
          },
        ],
      },
    ],
  };

  const raw = Buffer.from(JSON.stringify(body));
  const sig = `sha256=${crypto.createHmac('sha256', SECRET).update(raw).digest('hex')}`;

  return { body, sig };
}

// ── Build full service tree ───────────────────────────────────────────────────

interface ServiceTree {
  conversationService: ConversationService;
  metaWebhookService: MetaWebhookService;
  controller: MetaWebhookController;
  redis: InstanceType<typeof IORedisMock>;
  metaSenderStub: { sendText: jest.Mock; sendTemplate: jest.Mock };
  messageDispatcherStub: { dispatch: jest.Mock };
  queueStub: { add: jest.Mock };
  markerStore: {
    setIfAbsent: jest.Mock;
    incrWithTtl: jest.Mock;
    exists: jest.Mock;
    delete: jest.Mock;
  };
  repos: {
    residentRepo: InMemoryResidentRepository;
    condominiumRepo: InMemoryCondominiumRepository;
    rulesRepo: InMemoryCondominiumRulesRepository;
    sessionRepo: InMemorySessionRepository;
    messageRepo: InMemoryMessageRepository;
    tenantRepo: InMemoryTenantRepository;
    operatorRepo: InMemoryOperatorRepository;
    apartmentRepo: InMemoryApartmentRepository;
  };
}

function buildServiceTree(llmService: FakeLLMService): ServiceTree {
  const redis = new IORedisMock() as any;

  // Repositories
  const tenantRepo = new InMemoryTenantRepository();
  const condominiumRepo = new InMemoryCondominiumRepository();
  const rulesRepo = new InMemoryCondominiumRulesRepository();
  const residentRepo = new InMemoryResidentRepository();
  const operatorRepo = new InMemoryOperatorRepository();
  const sessionRepo = new InMemorySessionRepository();
  const messageRepo = new InMemoryMessageRepository();
  const frequentVisitorRepo = new InMemoryFrequentVisitorRepository();
  const escalationRepo = new InMemoryEscalationRepository();
  const apartmentRepo = new InMemoryApartmentRepository();

  // Domain services (real)
  const residentService = new ResidentService(residentRepo, apartmentRepo);
  const condominiumService = new CondominiumService(condominiumRepo);
  const condominiumRulesService = new CondominiumRulesService(rulesRepo, condominiumRepo);
  const sessionService = new SessionService(sessionRepo);
  const messageService = new MessageService(messageRepo);
  const frequentVisitorService = new FrequentVisitorService(frequentVisitorRepo);
  const referenceValidatorStub = {
    assertReferences: jest.fn().mockResolvedValue(undefined),
  } as any;
  const noopSessionGateway = {
    findById: jest.fn(),
    findOpenByPhone: jest.fn(),
    create: jest.fn(),
    updateStatus: jest.fn(),
  };
  const noopReviewScheduler = { schedule: jest.fn() };
  const escalationService = new EscalationService(
    escalationRepo,
    referenceValidatorStub,
    noopSessionGateway as any,
    noopReviewScheduler,
  );

  // Stubs
  const metaSenderStub = {
    sendText: jest.fn().mockResolvedValue(undefined),
    sendTemplate: jest.fn().mockResolvedValue(true),
  } as any;

  const messageDispatcherStub = {
    dispatch: jest.fn().mockResolvedValue(undefined),
  } as any;

  const syndicServiceStub = {
    findActiveByPhone: jest.fn().mockResolvedValue([]),
  } as any;

  // T22: conversation state (collection flows, 24h window, review attempts) is
  // Postgres-backed via IConversationStateStore. Stub it permissively for the smoke.
  const conversationStateStore = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    exists: jest.fn().mockResolvedValue(false),
  } as any;

  // Real tool executor with situator mock
  const situatorMockRepo = new SituatorMockRepository();
  const toolExecutorService = new ToolExecutorService(
    frequentVisitorService,
    { create: jest.fn().mockResolvedValue({ id: 'prereg-1' }) } as any, // visitorPreregistrationService
    situatorMockRepo,
    { findByResidentId: jest.fn().mockResolvedValue([]) } as any, // deviceService
    { create: jest.fn().mockResolvedValue({ id: 'occ-1' }) } as any, // occurrenceService
    conversationStateStore,
  );

  // queue stub: calls conversationService.processMessage directly for non-delayed adds
  // (delayed adds = mutex re-queues — captured but NOT processed to avoid recursion)
  const queueStub = { add: jest.fn() } as any;

  const systemPromptBuilder = new SystemPromptBuilder();

  // T18/T20/T23: dedup/idempotency markers, the per-phone lock, and rate limiting
  // are Postgres-backed via IMarkerStore / IRateLimitStore. Stub the stores
  // permissively so the smoke flow runs: setIfAbsent→true (new wamid / lock
  // acquired), incrWithTtl→1 (requeue under cap), exists→false. PROD-EDGE-06
  // overrides setIfAbsent→false to simulate a held lock.
  const markerStore = {
    setIfAbsent: jest.fn().mockResolvedValue(true),
    incrWithTtl: jest.fn().mockResolvedValue(1),
    exists: jest.fn().mockResolvedValue(false),
    delete: jest.fn().mockResolvedValue(undefined),
  } as any;
  const rateLimitStore = {
    isAllowed: jest.fn().mockResolvedValue(true),
    increment: jest.fn().mockResolvedValue(1),
  } as any;

  const conversationService = new ConversationService(
    residentService,
    condominiumService,
    condominiumRulesService,
    sessionService,
    messageService,
    metaSenderStub,
    systemPromptBuilder,
    llmService,
    toolExecutorService,
    escalationService,
    messageDispatcherStub,
    syndicServiceStub,
    apartmentRepo,
    queueStub,
    markerStore,
    conversationStateStore,
  );

  // Wire queue stub to processor AFTER conversationService is constructed
  queueStub.add.mockImplementation(async (_name: string, data: WhatsAppJobData, opts?: any) => {
    if (!opts?.delay) {
      await conversationService.processMessage(data);
    }
  });

  // T14: MetaWebhookService publishes via IJobPublisher. Wrap the smoke queueStub
  // in the real BullMqPublisher so `queueStub.add('msg:<wamid>', job)` still fires
  // the wired mockImplementation that drives processMessage end-to-end.
  const metaWebhookService = new MetaWebhookService(
    markerStore,
    rateLimitStore,
    metaSenderStub,
    new BullMqPublisher(queueStub, queueStub),
  );
  const controller = new MetaWebhookController(metaWebhookService);

  return {
    conversationService,
    metaWebhookService,
    controller,
    redis,
    markerStore,
    metaSenderStub,
    messageDispatcherStub,
    queueStub,
    repos: {
      residentRepo,
      condominiumRepo,
      rulesRepo,
      sessionRepo,
      messageRepo,
      tenantRepo,
      operatorRepo,
      apartmentRepo,
    },
  };
}

// ── Test setup ────────────────────────────────────────────────────────────────

beforeAll(() => {
  process.env.META_APP_SECRET = SECRET;
});

beforeEach(async () => {
  wamidSeq = 0;
  await new IORedisMock().flushall();
  jest.clearAllMocks();
});

afterEach(() => {
  delete process.env.TENANT_ID;
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('Pipeline Smoke — PROD-SMOKE-01..05 + PROD-EDGE-05 + PROD-EDGE-06', () => {
  // ── PROD-SMOKE-01 ───────────────────────────────────────────────────────────

  it('[PROD-SMOKE-01] HTTP POST valid webhook → 200 + job enqueued + LLM called + dispatch invoked', async () => {
    const llm = new FakeLLMService(textThenStructured('Olá! Posso ajudar com o acesso.'));
    const { controller, metaWebhookService, queueStub, messageDispatcherStub, repos } =
      buildServiceTree(llm);

    const seed = await seedTwoTenants(repos);
    process.env.TENANT_ID = seed.tenantA.id;

    const { body, sig } = makeWebhookPayload(seed.residentA.phone);
    const app = buildTestApp({ controller });

    const res = await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', sig)
      .send(JSON.stringify(body));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true });

    // Wait for fire-and-forget handleIncoming to complete
    await new Promise((r) => setTimeout(r, 80));

    // Job was enqueued (queue.add with no delay = direct processing)
    expect(queueStub.add).toHaveBeenCalledTimes(1);

    // LLM was called (text + structured output = 2 calls)
    expect(llm.callCount).toBe(2);

    // Final dispatch invoked with response text
    expect(messageDispatcherStub.dispatch).toHaveBeenCalledTimes(1);
    const dispatchArg = messageDispatcherStub.dispatch.mock.calls[0][0];
    expect(dispatchArg.sequence.messages[0].text).toBe('Olá! Posso ajudar com o acesso.');
  });

  // ── PROD-SMOKE-02 ───────────────────────────────────────────────────────────

  it('[PROD-SMOKE-02] tool_call registerAccess → ToolExecutor invoked + LLM called 3×', async () => {
    const finalText = 'Acesso de visitante registrado com sucesso!';
    const llm = new FakeLLMService(toolThenTextThenStructured(finalText));
    const { conversationService, repos, messageDispatcherStub } = buildServiceTree(llm);

    const seed = await seedTwoTenants(repos);
    process.env.TENANT_ID = seed.tenantA.id;

    const jobData: WhatsAppJobData = {
      tenantId: seed.tenantA.id,
      phoneNumberId: PHONE_NUMBER_ID,
      from: seed.residentA.phone,
      wamid: 'wamid-smoke02-tool',
      type: 'text',
      text: 'Quero registrar uma visita',
      timestamp: '1700000001',
    };

    await conversationService.processMessage(jobData);

    // LLM called 3×: initial (tool_use) + after tool result (end_turn) + structured output
    expect(llm.callCount).toBe(3);

    // Dispatch called with final text
    expect(messageDispatcherStub.dispatch).toHaveBeenCalledTimes(1);
    const arg = messageDispatcherStub.dispatch.mock.calls[0][0];
    expect(arg.sequence.messages[0].text).toBe(finalText);
  });

  // ── PROD-SMOKE-03 ───────────────────────────────────────────────────────────

  it('[PROD-SMOKE-03] LLM throws → fallback sendText called, no crash', async () => {
    const throwingLLM = new FakeLLMService([]); // empty queue → throws on first call
    const { conversationService, repos, metaSenderStub } = buildServiceTree(throwingLLM);

    const seed = await seedTwoTenants(repos);
    process.env.TENANT_ID = seed.tenantA.id;

    const jobData: WhatsAppJobData = {
      tenantId: seed.tenantA.id,
      phoneNumberId: PHONE_NUMBER_ID,
      from: seed.residentA.phone,
      wamid: 'wamid-smoke03-llm-error',
      type: 'text',
      text: 'Olá',
      timestamp: '1700000002',
    };

    await expect(conversationService.processMessage(jobData)).resolves.not.toThrow();

    // Fallback message sent to user
    expect(metaSenderStub.sendText).toHaveBeenCalledWith(seed.residentA.phone, FALLBACK_MESSAGE);
  });

  // ── PROD-SMOKE-04 ───────────────────────────────────────────────────────────

  it('[PROD-SMOKE-04] no real network calls — fetch and generateContent are never invoked', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch' as any).mockResolvedValue({} as any);
    const { GoogleGenAI } = require('@google/genai');
    const geminiInstance = new GoogleGenAI({} as any);

    const llm = new FakeLLMService(textThenStructured('Tudo certo!'));
    const { conversationService, repos } = buildServiceTree(llm);

    const seed = await seedTwoTenants(repos);
    process.env.TENANT_ID = seed.tenantA.id;

    await conversationService.processMessage({
      tenantId: seed.tenantA.id,
      phoneNumberId: PHONE_NUMBER_ID,
      from: seed.residentA.phone,
      wamid: 'wamid-smoke04-nofetch',
      type: 'text',
      text: 'Teste sem rede',
      timestamp: '1700000003',
    });

    // Zero real outbound calls
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(geminiInstance.models.generateContent).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });

  // ── PROD-SMOKE-05 (GCR-19 C-DUP) ────────────────────────────────────────────

  it('[PROD-SMOKE-05] duplicate wamid via webhook → exactly one enqueue and one dispatch', async () => {
    const llm = new FakeLLMService(textThenStructured('Resposta única'));
    const tree = buildServiceTree(llm);
    const seed = await seedTwoTenants(tree.repos);
    process.env.TENANT_ID = seed.tenantA.id;

    // Stateful wamid dedup — mirrors Postgres setIfAbsent (true once per key).
    const seen = new Set<string>();
    tree.markerStore.setIfAbsent.mockImplementation(async (_tenantId: string, key: string) => {
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const fixedWamid = 'wamid-gcr19-dedup-fixed';
    const { body, sig } = makeWebhookPayload(seed.residentA.phone, fixedWamid);
    const app = buildTestApp({ controller: tree.controller });

    const post = () =>
      request(app)
        .post('/webhook')
        .set('Content-Type', 'application/json')
        .set('x-hub-signature-256', sig)
        .send(JSON.stringify(body));

    await post();
    await new Promise((r) => setTimeout(r, 80));
    await post();
    await new Promise((r) => setTimeout(r, 80));

    expect(tree.queueStub.add).toHaveBeenCalledTimes(1);
    expect(llm.callCount).toBe(2);
    expect(tree.messageDispatcherStub.dispatch).toHaveBeenCalledTimes(1);
  });

  // ── PROD-EDGE-05 ────────────────────────────────────────────────────────────

  it('[PROD-EDGE-05] resident deleted between enqueue and process → worker aborts gracefully without crash', async () => {
    const llm = new FakeLLMService(textThenStructured('Nunca deve ser chamado'));
    const { conversationService, repos, metaSenderStub } = buildServiceTree(llm);

    const seed = await seedTwoTenants(repos);
    process.env.TENANT_ID = seed.tenantA.id;

    // Simulate resident deleted before processing
    repos.residentRepo.storage = repos.residentRepo.storage.filter(
      (r) => r.id !== seed.residentA.id,
    );

    const jobData: WhatsAppJobData = {
      tenantId: seed.tenantA.id,
      phoneNumberId: PHONE_NUMBER_ID,
      from: seed.residentA.phone,
      wamid: 'wamid-edge05-deleted',
      type: 'text',
      text: 'Olá',
      timestamp: '1700000004',
    };

    // Must not throw — service detects unknown resident and returns
    await expect(conversationService.processMessage(jobData)).resolves.not.toThrow();

    // LLM never called (aborted before reaching LLM step)
    expect(llm.callCount).toBe(0);

    // Service sends "not found" notification to the user
    expect(metaSenderStub.sendText).toHaveBeenCalledWith(
      seed.residentA.phone,
      expect.stringContaining('cadastro'),
    );
  });

  // ── PROD-EDGE-06 ────────────────────────────────────────────────────────────

  it('[PROD-EDGE-06] mutex lock already held → second job re-queued with delay, not double-processed', async () => {
    const llm2 = new FakeLLMService(textThenStructured('Resposta sob lock'));
    const treeWithLock = buildServiceTree(llm2);
    const seed = await seedTwoTenants(treeWithLock.repos);
    process.env.TENANT_ID = seed.tenantA.id;

    // T23: the per-phone mutex is now the Postgres marker store. Simulate the lock
    // being held by another worker → setIfAbsent reports the key already present.
    treeWithLock.markerStore.setIfAbsent.mockResolvedValue(false);

    const jobData: WhatsAppJobData = {
      tenantId: seed.tenantA.id,
      phoneNumberId: PHONE_NUMBER_ID,
      from: seed.residentA.phone,
      wamid: 'wamid-edge06-concurrent',
      type: 'text',
      text: 'Segundo job simultâneo',
      timestamp: '1700000005',
    };

    await treeWithLock.conversationService.processMessage(jobData);

    // LLM NOT called — job was re-queued, not processed
    expect(llm2.callCount).toBe(0);

    // Job re-queued with delay=1000 (mutex back-off)
    expect(treeWithLock.queueStub.add).toHaveBeenCalledWith(
      expect.stringContaining('wamid-edge06-concurrent'),
      expect.objectContaining({ wamid: 'wamid-edge06-concurrent' }),
      { delay: 1000 },
    );
  });
});
