import SituatorService, { DEFAULT_PROCEDURES } from '../services/SituatorService';

jest.mock('../../../lib/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
  handle: jest.fn(),
}));

function makeService() {
  const rulesRepo = { findByCondominiumId: jest.fn() };
  const service = new SituatorService(rulesRepo as any);

  return { service, rulesRepo };
}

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

    expect(DEFAULT_PROCEDURES.serviceProviderAllowedHours).toEqual({ start: '08:00', end: '18:00' });
  });

  it('realEstateAgentAllowedHours deep-equals { start: "09:00", end: "17:00" }', () => {

    expect(DEFAULT_PROCEDURES.realEstateAgentAllowedHours).toEqual({ start: '09:00', end: '17:00' });
  });
});

describe('getCondominiumProcedures — rules null (full fallback)', () => {

  let service: SituatorService;
  let rulesRepo: { findByCondominiumId: jest.Mock };

  beforeEach(() => {

    ({ service, rulesRepo } = makeService());
    rulesRepo.findByCondominiumId.mockResolvedValue(null);
  });

  it('retorna requiresVisitorDocument === false (DEFAULT)', async () => {

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.requiresVisitorDocument).toBe(false);
  });

  it('retorna requiresProviderDocument === true (DEFAULT)', async () => {

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.requiresProviderDocument).toBe(true);
  });

  it('retorna allowsRemoteAuthorization === true (DEFAULT)', async () => {

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.allowsRemoteAuthorization).toBe(true);
  });

  it('retorna maxSimultaneousVisitors === null (DEFAULT)', async () => {

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.maxSimultaneousVisitors).toBeNull();
  });

  it('retorna customProcedures === null (DEFAULT)', async () => {

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.customProcedures).toBeNull();
  });

  it('retorna serviceProviderAllowedHours deep-igual a { start: "08:00", end: "18:00" } (DEFAULT)', async () => {

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.serviceProviderAllowedHours).toEqual({ start: '08:00', end: '18:00' });
  });

  it('retorna realEstateAgentAllowedHours deep-igual a { start: "09:00", end: "17:00" } (DEFAULT)', async () => {

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.realEstateAgentAllowedHours).toEqual({ start: '09:00', end: '17:00' });
  });
});

const BASE_RULES = {
  requiresVisitorDocument: false,
  requiresProviderDocument: false,
  allowsRemoteAuthorization: false,
  maxSimultaneousVisitors: null,
  customProcedures: null,
};

describe('getCondominiumProcedures — rules com valores (sem fallback)', () => {

  let service: SituatorService;
  let rulesRepo: { findByCondominiumId: jest.Mock };

  beforeEach(() => {

    ({ service, rulesRepo } = makeService());
  });

  it('rules com requiresVisitorDocument: true → resultado tem requiresVisitorDocument === true', async () => {

    rulesRepo.findByCondominiumId.mockResolvedValue({ ...BASE_RULES, requiresVisitorDocument: true });

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.requiresVisitorDocument).toBe(true);
  });

  it('rules com requiresProviderDocument: false → resultado tem requiresProviderDocument === false (ignora DEFAULT true)', async () => {

    rulesRepo.findByCondominiumId.mockResolvedValue({ ...BASE_RULES, requiresProviderDocument: false });

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.requiresProviderDocument).toBe(false);
  });

  it('rules com allowsRemoteAuthorization: false → resultado tem allowsRemoteAuthorization === false', async () => {

    rulesRepo.findByCondominiumId.mockResolvedValue({ ...BASE_RULES, allowsRemoteAuthorization: false });

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.allowsRemoteAuthorization).toBe(false);
  });

  it('rules com maxSimultaneousVisitors: 5 → resultado tem maxSimultaneousVisitors === 5', async () => {

    rulesRepo.findByCondominiumId.mockResolvedValue({ ...BASE_RULES, maxSimultaneousVisitors: 5 });

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.maxSimultaneousVisitors).toBe(5);
  });

  it("rules com customProcedures: 'Tocar campainha' → resultado tem customProcedures === 'Tocar campainha'", async () => {

    rulesRepo.findByCondominiumId.mockResolvedValue({ ...BASE_RULES, customProcedures: 'Tocar campainha' });

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.customProcedures).toBe('Tocar campainha');
  });
});

describe('getCondominiumProcedures — hours são sempre DEFAULT (invariante)', () => {

  let service: SituatorService;
  let rulesRepo: { findByCondominiumId: jest.Mock };

  beforeEach(() => {

    ({ service, rulesRepo } = makeService());
    rulesRepo.findByCondominiumId.mockResolvedValue({
      requiresVisitorDocument: true,
      requiresProviderDocument: true,
      allowsRemoteAuthorization: true,
      maxSimultaneousVisitors: null,
      customProcedures: null,
    });
  });

  it('serviceProviderAllowedHours é sempre { start: "08:00", end: "18:00" } independente do conteúdo de rules', async () => {

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.serviceProviderAllowedHours).toEqual({ start: '08:00', end: '18:00' });
  });

  it('realEstateAgentAllowedHours é sempre { start: "09:00", end: "17:00" } independente do conteúdo de rules', async () => {

    const result = await service.getCondominiumProcedures('tenant-1', 'condo-1');

    expect(result.realEstateAgentAllowedHours).toEqual({ start: '09:00', end: '17:00' });
  });
});