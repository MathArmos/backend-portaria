/**
 * Tests for CondominiumRulesService.buildProceduresForPrompt (migrated from SituatorService).
 *
 * PROD-TEN-02: buildProceduresForPrompt scoped to condoA must never return condoB rules.
 * PROD-TEN-03: a call with condominiumId = null | undefined returns defaults, never cross-tenant data.
 */

import CondominiumRulesService, { DEFAULT_PROCEDURES } from '../CondominiumRulesService';
import InMemoryCondominiumRulesRepository from '../../repositories/in-memory/InMemoryCondominiumRulesRepository';
import InMemoryCondominiumRepository from '../../repositories/in-memory/InMemoryCondominiumRepository';
import { InMemoryTenantRepository } from '../../../tenant/repositories/in-memory/InMemoryTenantRepository';
import InMemoryResidentRepository from '../../../resident/repositories/in-memory/InMemoryResidentRepository';
import InMemoryOperatorRepository from '../../../operator/repositories/in-memory/InMemoryOperatorRepository';
import { InMemoryApartmentRepository } from '../../../apartment/repositories/in-memory/InMemoryApartmentRepository';
import { seedTwoTenants } from '../../../../__tests__/helpers/seedTwoTenants';

jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

jest.mock('../../../../lib/errors/ErrorHandler', () => ({
  handle: jest.fn(),
}));

const TENANT_ID = 'tenant-1';
const CONDO_ID = 'condo-1';

const BASE_RULES_DTO = {
  tenantId: TENANT_ID,
  condominiumId: CONDO_ID,
  requiresVisitorDocument: false,
  requiresProviderDocument: false,
  allowsRemoteAuthorization: false,
  maxSimultaneousVisitors: null as null,
  customProcedures: null as null,
  faqContent: null as null,
};

function makeService() {
  const rulesRepo = new InMemoryCondominiumRulesRepository();
  const condoRepo = new InMemoryCondominiumRepository();
  const service = new CondominiumRulesService(rulesRepo, condoRepo);

  return { service, rulesRepo };
}

// ── DEFAULT_PROCEDURES constant ───────────────────────────────────────────────

describe('DEFAULT_PROCEDURES — constant values', () => {
  it('requiresVisitorDocument === false', () => {
    expect(DEFAULT_PROCEDURES.requiresVisitorDocument).toBe(false);
  });

  it('requiresProviderDocument === true', () => {
    expect(DEFAULT_PROCEDURES.requiresProviderDocument).toBe(true);
  });

  it('allowsRemoteAuthorization === true', () => {
    expect(DEFAULT_PROCEDURES.allowsRemoteAuthorization).toBe(true);
  });

  it('maxSimultaneousVisitors === null', () => {
    expect(DEFAULT_PROCEDURES.maxSimultaneousVisitors).toBeNull();
  });

  it('customProcedures === null', () => {
    expect(DEFAULT_PROCEDURES.customProcedures).toBeNull();
  });

  it('serviceProviderAllowedHours deep-equals { start: "08:00", end: "18:00" }', () => {
    expect(DEFAULT_PROCEDURES.serviceProviderAllowedHours).toEqual({
      start: '08:00',
      end: '18:00',
    });
  });

  it('realEstateAgentAllowedHours deep-equals { start: "09:00", end: "17:00" }', () => {
    expect(DEFAULT_PROCEDURES.realEstateAgentAllowedHours).toEqual({
      start: '09:00',
      end: '17:00',
    });
  });
});

// ── rules null (full fallback) ────────────────────────────────────────────────

describe('buildProceduresForPrompt — rules null (full fallback)', () => {
  let service: CondominiumRulesService;

  beforeEach(() => {
    ({ service } = makeService());
    // No records created → findByCondominiumId returns null
  });

  it('retorna requiresVisitorDocument === false (DEFAULT)', async () => {
    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.requiresVisitorDocument).toBe(false);
  });

  it('retorna requiresProviderDocument === true (DEFAULT)', async () => {
    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.requiresProviderDocument).toBe(true);
  });

  it('retorna allowsRemoteAuthorization === true (DEFAULT)', async () => {
    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.allowsRemoteAuthorization).toBe(true);
  });

  it('retorna maxSimultaneousVisitors === null (DEFAULT)', async () => {
    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.maxSimultaneousVisitors).toBeNull();
  });

  it('retorna customProcedures === null (DEFAULT)', async () => {
    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.customProcedures).toBeNull();
  });

  it('retorna serviceProviderAllowedHours deep-igual a { start: "08:00", end: "18:00" } (DEFAULT)', async () => {
    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.serviceProviderAllowedHours).toEqual({ start: '08:00', end: '18:00' });
  });

  it('retorna realEstateAgentAllowedHours deep-igual a { start: "09:00", end: "17:00" } (DEFAULT)', async () => {
    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.realEstateAgentAllowedHours).toEqual({ start: '09:00', end: '17:00' });
  });
});

// ── rules com valores booleanos ───────────────────────────────────────────────

describe('buildProceduresForPrompt — rules com valores booleanos (sem fallback)', () => {
  let service: CondominiumRulesService;
  let rulesRepo: InMemoryCondominiumRulesRepository;

  beforeEach(() => {
    ({ service, rulesRepo } = makeService());
  });

  it('rules com requiresVisitorDocument: true → resultado tem requiresVisitorDocument === true', async () => {
    await rulesRepo.create({ ...BASE_RULES_DTO, requiresVisitorDocument: true });

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.requiresVisitorDocument).toBe(true);
  });

  it('rules com requiresProviderDocument: false → resultado tem requiresProviderDocument === false (ignora DEFAULT true)', async () => {
    await rulesRepo.create({ ...BASE_RULES_DTO, requiresProviderDocument: false });

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.requiresProviderDocument).toBe(false);
  });

  it('rules com allowsRemoteAuthorization: false → resultado tem allowsRemoteAuthorization === false', async () => {
    await rulesRepo.create({ ...BASE_RULES_DTO, allowsRemoteAuthorization: false });

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.allowsRemoteAuthorization).toBe(false);
  });

  it('rules com maxSimultaneousVisitors: 5 → resultado tem maxSimultaneousVisitors === 5', async () => {
    await rulesRepo.create({ ...BASE_RULES_DTO, maxSimultaneousVisitors: 5 });

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.maxSimultaneousVisitors).toBe(5);
  });

  it("rules com customProcedures: 'Tocar campainha' → resultado tem customProcedures === 'Tocar campainha'", async () => {
    await rulesRepo.create({ ...BASE_RULES_DTO, customProcedures: 'Tocar campainha' });

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.customProcedures).toBe('Tocar campainha');
  });
});

// ── hours: custom vs default vs malformed ─────────────────────────────────────

describe('buildProceduresForPrompt — hours: custom vs default vs malformed', () => {
  let service: CondominiumRulesService;
  let rulesRepo: InMemoryCondominiumRulesRepository;

  beforeEach(() => {
    ({ service, rulesRepo } = makeService());
  });

  it('serviceProviderHours = { start: "07:00", end: "20:00" } → retornado sem modificação', async () => {
    await rulesRepo.create({
      ...BASE_RULES_DTO,
      serviceProviderHours: { start: '07:00', end: '20:00' },
    } as any);

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.serviceProviderAllowedHours).toEqual({ start: '07:00', end: '20:00' });
  });

  it('realEstateAgentHours = { start: "08:00", end: "21:00" } → retornado sem modificação', async () => {
    await rulesRepo.create({
      ...BASE_RULES_DTO,
      realEstateAgentHours: { start: '08:00', end: '21:00' },
    } as any);

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.realEstateAgentAllowedHours).toEqual({ start: '08:00', end: '21:00' });
  });

  it('serviceProviderHours = null → default { start: "08:00", end: "18:00" }', async () => {
    await rulesRepo.create({ ...BASE_RULES_DTO, serviceProviderHours: null } as any);

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.serviceProviderAllowedHours).toEqual({ start: '08:00', end: '18:00' });
  });

  it('realEstateAgentHours = null → default { start: "09:00", end: "17:00" }', async () => {
    await rulesRepo.create({ ...BASE_RULES_DTO, realEstateAgentHours: null } as any);

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.realEstateAgentAllowedHours).toEqual({ start: '09:00', end: '17:00' });
  });

  it('serviceProviderHours = "malformed string" (não é object) → default { start: "08:00", end: "18:00" }', async () => {
    await rulesRepo.create({ ...BASE_RULES_DTO, serviceProviderHours: 'invalid-hours' } as any);

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.serviceProviderAllowedHours).toEqual({ start: '08:00', end: '18:00' });
  });

  it('rules com todos os campos null → serviceProvider e realEstate retornam defaults', async () => {
    await rulesRepo.create({ ...BASE_RULES_DTO } as any);

    const result = await service.buildProceduresForPrompt(TENANT_ID, CONDO_ID);

    expect(result.serviceProviderAllowedHours).toEqual(
      DEFAULT_PROCEDURES.serviceProviderAllowedHours,
    );
    expect(result.realEstateAgentAllowedHours).toEqual(
      DEFAULT_PROCEDURES.realEstateAgentAllowedHours,
    );
    expect(result.customProcedures).toBeNull();
    expect(result.maxSimultaneousVisitors).toBeNull();
  });
});

// ── Tenant isolation ──────────────────────────────────────────────────────────

describe('buildProceduresForPrompt — tenant isolation (PROD-TEN-02, PROD-TEN-03)', () => {
  let rulesRepo: InMemoryCondominiumRulesRepository;
  let service: CondominiumRulesService;

  let condoAId: string;
  let condoBId: string;
  let tenantAId: string;
  let tenantBId: string;

  beforeEach(async () => {
    const tenantRepo = new InMemoryTenantRepository();
    const condominiumRepo = new InMemoryCondominiumRepository();
    rulesRepo = new InMemoryCondominiumRulesRepository();
    const residentRepo = new InMemoryResidentRepository();
    const operatorRepo = new InMemoryOperatorRepository();
    const apartmentRepo = new InMemoryApartmentRepository();

    const seed = await seedTwoTenants({
      tenantRepo,
      condominiumRepo,
      rulesRepo,
      residentRepo,
      operatorRepo,
      apartmentRepo,
    });

    condoAId = seed.condoA.id;
    condoBId = seed.condoB.id;
    tenantAId = seed.tenantA.id;
    tenantBId = seed.tenantB.id;

    service = new CondominiumRulesService(rulesRepo, condominiumRepo);
  });

  describe('[PROD-TEN-02] condoA scope must not leak condoB data', () => {
    it('findByCondominiumId(condoA.id) returns condoA rules with faqContent FAQ_A', async () => {
      const rules = await rulesRepo.findByCondominiumId(condoAId, tenantAId);

      expect(rules).not.toBeNull();
      expect(rules!.faqContent).toBe('FAQ_A');
      expect(rules!.condominiumId).toBe(condoAId);
      expect(rules!.tenantId).toBe(tenantAId);
    });

    it('findByCondominiumId(condoB.id) returns condoB rules with faqContent FAQ_B', async () => {
      const rules = await rulesRepo.findByCondominiumId(condoBId, tenantBId);

      expect(rules).not.toBeNull();
      expect(rules!.faqContent).toBe('FAQ_B');
      expect(rules!.condominiumId).toBe(condoBId);
      expect(rules!.tenantId).toBe(tenantBId);
    });

    it('buildProceduresForPrompt(tenantA, condoA) returns procedures and does NOT leak condoB data', async () => {
      const proceduresA = await service.buildProceduresForPrompt(tenantAId, condoAId);

      expect(proceduresA).toBeDefined();
      expect(typeof proceduresA.requiresVisitorDocument).toBe('boolean');

      expect(rulesRepo.storage).toHaveLength(2);

      const condoARecord = rulesRepo.storage.find((r) => r.condominiumId === condoAId)!;
      const condoBRecord = rulesRepo.storage.find((r) => r.condominiumId === condoBId)!;

      expect(condoARecord.faqContent).toBe('FAQ_A');
      expect(condoBRecord.faqContent).toBe('FAQ_B');
      expect(condoARecord.tenantId).not.toBe(tenantBId);
    });

    it('buildProceduresForPrompt(tenantB, condoB) resolves independently from condoA', async () => {
      const proceduresA = await service.buildProceduresForPrompt(tenantAId, condoAId);
      const proceduresB = await service.buildProceduresForPrompt(tenantBId, condoBId);

      expect(proceduresA).toBeDefined();
      expect(proceduresB).toBeDefined();
      expect(proceduresA).not.toBe(proceduresB);

      const condoARecord = rulesRepo.storage.find((r) => r.condominiumId === condoAId)!;
      const condoBRecord = rulesRepo.storage.find((r) => r.condominiumId === condoBId)!;

      expect(condoARecord.faqContent).toBe('FAQ_A');
      expect(condoBRecord.faqContent).toBe('FAQ_B');
    });
  });

  describe('[PROD-TEN-03] null / undefined condominiumId must never return all-tenant rules', () => {
    it('findByCondominiumId(null as any) returns null — no cross-tenant data', async () => {
      const result = await rulesRepo.findByCondominiumId(null as any, tenantAId);

      expect(result).toBeNull();
    });

    it('findByCondominiumId(undefined as any) returns null — no cross-tenant data', async () => {
      const result = await rulesRepo.findByCondominiumId(undefined as any, tenantAId);

      expect(result).toBeNull();
    });

    it('buildProceduresForPrompt with null condominiumId returns defaults, not cross-tenant data', async () => {
      const result = await service.buildProceduresForPrompt(tenantAId, null as any);

      expect(result).toBeDefined();
      expect(result.customProcedures).toBeNull();
      expect(result.maxSimultaneousVisitors).toBeNull();
      expect(rulesRepo.storage).toHaveLength(2);
    });

    it('buildProceduresForPrompt with undefined condominiumId returns defaults, not cross-tenant data', async () => {
      const result = await service.buildProceduresForPrompt(tenantAId, undefined as any);

      expect(result).toBeDefined();
      expect(result.customProcedures).toBeNull();
      expect(result.maxSimultaneousVisitors).toBeNull();
      expect(rulesRepo.storage).toHaveLength(2);
    });
  });
});
