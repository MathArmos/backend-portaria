/**
 * PROD-TEN-04 — Tenant isolation in SystemPromptBuilder
 *
 * Proves that ConversationService feeds ONLY the requesting tenant's
 * CondominiumRules (and therefore FAQ) to SystemPromptBuilder.build,
 * never leaking a foreign tenant's data into the built prompt.
 *
 * Strategy
 * --------
 * - Use REAL SystemPromptBuilder (not mocked) so that we test actual text output.
 * - Spy on SystemPromptBuilder.prototype.build to capture the `rules` argument
 *   AND the returned string.
 * - Wire real InMemory repositories through real Service classes so lookups are
 *   genuinely tenant-scoped.
 * - Stub the LLM, Meta sender, Situator, queue, escalation, and Redis so no
 *   network/IO happens.
 */

import ConversationService from '../services/ConversationService';
import SystemPromptBuilder from '../../prompt/services/SystemPromptBuilder';
import ResidentService from '../../../resident/services/ResidentService';
import CondominiumService from '../../../condominium/services/CondomiumService';
import CondominiumRulesService from '../../../condominium/services/CondominiumRulesService';
import SessionService from '../../../session/services/SessionService';

import { InMemoryTenantRepository } from '../../../tenant/repositories/in-memory/InMemoryTenantRepository';
import InMemoryCondominiumRepository from '../../../condominium/repositories/in-memory/InMemoryCondominiumRepository';
import InMemoryCondominiumRulesRepository from '../../../condominium/repositories/in-memory/InMemoryCondominiumRulesRepository';
import InMemoryResidentRepository from '../../../resident/repositories/in-memory/InMemoryResidentRepository';
import InMemoryOperatorRepository from '../../../operator/repositories/in-memory/InMemoryOperatorRepository';
import { InMemorySessionRepository } from '../../../session/repositories/in-memory/InMemorySessionRepository';
import { InMemoryApartmentRepository } from '../../../apartment/repositories/in-memory/InMemoryApartmentRepository';

import { seedTwoTenants } from '../../../../__tests__/helpers/seedTwoTenants';
import { WhatsAppJobData } from '../../../../lib/queues/WhatsAppQueue';

// ---------------------------------------------------------------------------
// Module-level mocks — must be hoisted before any imports are evaluated
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Helper: build a ConversationService backed by real repos + real prompt builder
// ---------------------------------------------------------------------------

function buildConversationService(overrides: Record<string, any> = {}) {
  const tenantRepo = new InMemoryTenantRepository();
  const condoRepo = new InMemoryCondominiumRepository();
  const rulesRepo = new InMemoryCondominiumRulesRepository();
  const residentRepo = new InMemoryResidentRepository();
  const operatorRepo = new InMemoryOperatorRepository();
  const sessionRepo = new InMemorySessionRepository();
  const apartmentRepo = new InMemoryApartmentRepository();

  const residentService = new ResidentService(residentRepo, apartmentRepo);
  const condominiumService = new CondominiumService(condoRepo);
  const condominiumRulesService = new CondominiumRulesService(rulesRepo, condoRepo);
  const sessionService = new SessionService(sessionRepo);

  // Real SystemPromptBuilder — NOT mocked
  const systemPromptBuilder = new SystemPromptBuilder();

  const stubs = {
    messageService: {
      create: jest.fn().mockResolvedValue({ id: 'msg1' }),
      findBySessionId: jest.fn().mockResolvedValue([]),
    },
    metaSenderService: {
      sendText: jest.fn().mockResolvedValue(undefined),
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
    residentService as any,
    condominiumService as any,
    condominiumRulesService as any,
    sessionService as any,
    stubs.messageService as any,
    stubs.metaSenderService as any,
    systemPromptBuilder as any,
    stubs.llmService as any,
    stubs.toolExecutorService as any,
    stubs.escalationService as any,
    stubs.messageDispatcherService as any,
    stubs.syndicService as any,
    apartmentRepo as any,
    stubs.redis as any,
    stubs.whatsAppQueue as any,
    stubs.markerStore as any,
    stubs.stateStore as any,
  );

  return {
    service,
    stubs,
    systemPromptBuilder,
    repos: {
      tenantRepo,
      condominiumRepo: condoRepo,
      rulesRepo,
      residentRepo,
      operatorRepo,
      sessionRepo,
      apartmentRepo,
    },
  };
}

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeJob(from: string): WhatsAppJobData {
  return {
    tenantId: '',
    from,
    wamid: `wamid-${from}`,
    text: 'Olá portaria',
    type: 'text',
    timestamp: String(Date.now()),
    phoneNumberId: 'phone-123',
  } as WhatsAppJobData;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ConversationService — PROD-TEN-04 (tenant isolation in system prompt)', () => {
  let buildSpy: jest.SpyInstance;
  let capturedPrompt: string;

  beforeEach(() => {
    // Save original before spying to avoid infinite recursion
    const originalBuild = SystemPromptBuilder.prototype.build;

    buildSpy = jest.spyOn(SystemPromptBuilder.prototype, 'build').mockImplementation(function (
      this: SystemPromptBuilder,
      ...args: Parameters<SystemPromptBuilder['build']>
    ) {
      capturedPrompt = '';
      const result: string = originalBuild.apply(this, args);
      capturedPrompt = result;

      return result;
    });

    capturedPrompt = '';
  });

  afterEach(() => {
    buildSpy.mockRestore();
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // PROD-TEN-04-a: residentA's phone → prompt must contain FAQ_A, not FAQ_B
  // -------------------------------------------------------------------------
  it('[PROD-TEN-04-a] residentA phone → system prompt contains FAQ_A and NOT FAQ_B', async () => {
    const { service, repos } = buildConversationService();

    const seed = await seedTwoTenants(repos);

    // ConversationService reads tenantId from TENANT_ID env
    process.env.TENANT_ID = seed.tenantA.id;

    try {
      await service.processMessage(makeJob(seed.residentA.phone));
    } finally {
      delete process.env.TENANT_ID;
    }

    expect(buildSpy).toHaveBeenCalledTimes(1);
    expect(capturedPrompt).toContain('FAQ_A');
    expect(capturedPrompt).not.toContain('FAQ_B');
  });

  // -------------------------------------------------------------------------
  // PROD-TEN-04-b: residentB's phone → prompt must contain FAQ_B, not FAQ_A
  // -------------------------------------------------------------------------
  it('[PROD-TEN-04-b] residentB phone → system prompt contains FAQ_B and NOT FAQ_A', async () => {
    const { service, repos } = buildConversationService();

    const seed = await seedTwoTenants(repos);

    process.env.TENANT_ID = seed.tenantB.id;

    try {
      await service.processMessage(makeJob(seed.residentB.phone));
    } finally {
      delete process.env.TENANT_ID;
    }

    expect(buildSpy).toHaveBeenCalledTimes(1);
    expect(capturedPrompt).toContain('FAQ_B');
    expect(capturedPrompt).not.toContain('FAQ_A');
  });

  // -------------------------------------------------------------------------
  // PROD-TEN-04-c: Cross-tenant leak simulation
  //
  // Scenario: TENANT_ID env = tenantA, but we inject a fake residentService
  // that returns residentB (from tenantB) for tenantA's phone.  This simulates
  // what would happen if findByPhone ignored the tenantId filter.
  //
  // ConversationService uses resident.condominiumId to resolve the condominium
  // and subsequently fetch condominiumRules. If it derives the condominiumId
  // from the (leaked) residentB, it will query rulesRepo with condoB.id, which
  // lives under tenantB. The real InMemoryCondominiumRulesRepository is NOT
  // tenant-scoped in findByCondominiumId — it finds rules by condominiumId alone.
  //
  // Therefore, if a leaked resident sneaks in, the prompt WILL contain tenantB's
  // FAQ. This is the cross-tenant gap: ConversationService trusts the output of
  // residentService.findByPhone without validating that resident.tenantId matches
  // the active tenantId.
  //
  // SPEC_DEVIATION: There is NO guard in ConversationService that cross-checks
  // resident.tenantId === tenantId after findByPhone returns. The service assumes
  // the repository is correctly scoped. If the repository leaks a foreign-tenant
  // resident (e.g., due to a SQL JOIN bug or missing WHERE clause), the wrong FAQ
  // will appear in the prompt. The test below documents this gap by asserting the
  // CURRENT (insecure) behavior: the prompt contains tenantB's FAQ_B even though
  // TENANT_ID is tenantA.
  // -------------------------------------------------------------------------
  it('[PROD-TEN-04-c] cross-tenant condominium access blocked by FIX-05 — tenant-scoped findById prevents FAQ leak', async () => {
    const { repos } = buildConversationService();
    const seed = await seedTwoTenants(repos);

    // Build service with a counterfeit residentService that returns residentB
    // regardless of the tenantId it is queried with.
    const leakyResidentService = {
      findByPhone: jest.fn().mockResolvedValue(seed.residentB),
    };

    // Use real CondominiumService and CondominiumRulesService backed by the same repos
    const condominiumService = new CondominiumService(repos.condominiumRepo);
    const condominiumRulesService = new CondominiumRulesService(
      repos.rulesRepo,
      repos.condominiumRepo,
    );
    const sessionService = new SessionService(repos.sessionRepo);
    const systemPromptBuilder = new SystemPromptBuilder();

    const leakyCaptured = { prompt: '' };

    const leakyBuildSpy = jest.spyOn(systemPromptBuilder, 'build').mockImplementation(function (
      this: SystemPromptBuilder,
      ...args: Parameters<SystemPromptBuilder['build']>
    ) {
      leakyBuildSpy.mockRestore();
      const result = systemPromptBuilder.build(...args);
      leakyCaptured.prompt = result;
      leakyBuildSpy.mockImplementation(() => result);
      return result;
    });

    const stubs = {
      situatorService: { getCondominiumProcedures: jest.fn().mockRejectedValue(new Error('n/a')) },
      messageService: {
        create: jest.fn().mockResolvedValue({ id: 'msg1' }),
        findBySessionId: jest.fn().mockResolvedValue([]),
      },
      metaSenderService: { sendText: jest.fn().mockResolvedValue(undefined) },
      llmService: {
        chat: jest.fn().mockResolvedValue({
          stopReason: 'end_turn',
          text: '{"messages":[{"text":"Olá!"}],"awaitingConfirmation":false}',
          toolCalls: [],
        }),
      },
      toolExecutorService: { execute: jest.fn() },
      escalationService: {
        create: jest.fn().mockResolvedValue({ id: 'esc-1' }),
        findBySessionId: jest.fn().mockResolvedValue([]),
        addReview: jest.fn().mockResolvedValue(undefined),
      },
      messageDispatcherService: { dispatch: jest.fn().mockResolvedValue(undefined) },
      syndicService: { findActiveByPhone: jest.fn().mockResolvedValue([]) },
      redis: {
        set: jest.fn().mockResolvedValue('OK'),
        del: jest.fn().mockResolvedValue(1),
        exists: jest.fn().mockResolvedValue(0),
        incr: jest.fn().mockResolvedValue(1),
        expire: jest.fn().mockResolvedValue(1),
      },
      whatsAppQueue: { add: jest.fn().mockResolvedValue(undefined) },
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
    };

    const leakyService = new ConversationService(
      leakyResidentService as any,
      condominiumService as any,
      condominiumRulesService as any,
      sessionService as any,
      stubs.messageService as any,
      stubs.metaSenderService as any,
      systemPromptBuilder as any,
      stubs.llmService as any,
      stubs.toolExecutorService as any,
      stubs.escalationService as any,
      stubs.messageDispatcherService as any,
      stubs.syndicService as any,
      new InMemoryApartmentRepository() as any,
      stubs.redis as any,
      stubs.whatsAppQueue as any,
      stubs.markerStore as any,
      stubs.stateStore as any,
    );

    // TENANT_ID is tenantA — but the leaky residentService returns residentB
    process.env.TENANT_ID = seed.tenantA.id;

    let thrown: Error | undefined;

    try {
      await leakyService.processMessage(makeJob(seed.residentA.phone));
    } catch (err: any) {
      thrown = err;
    } finally {
      delete process.env.TENANT_ID;
      leakyBuildSpy.mockRestore();
    }

    // FIX-05: tenant-scoped findById returns null for condoB when queried with tenantA.
    // ConversationService throws 'Condominium not found' — the cross-tenant lookup is blocked.
    expect(thrown?.message).toBe('Condominium not found');
    // FAQ_B is NOT leaked — the prompt was never built with cross-tenant data:
    expect(leakyCaptured.prompt).not.toContain('FAQ_B');
  });
});
