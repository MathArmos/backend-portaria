import { AGENT_TOOLS } from '../ToolDefinitions';
import ToolExecutorService, { sanitizeToolResult } from '../services/ToolExecutorService';
import SituatorMockRepository from '../../../situator/repositories/SituatorMockRepository';

jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../../lib/errors/ErrorHandler', () => ({
  ErrorHandler: { handle: jest.fn() },
}));

jest.mock('../../../../database/prisma', () => ({
  prisma: { action: { create: jest.fn().mockResolvedValue({}) } },
}));

describe('ToolExecutorService — Security', () => {
  let service: ToolExecutorService;

  const ctx = {
    tenantId: 't1',
    residentId: 'r1',
    condominiumId: 'c1',
    situatorAccountId: null,
    sessionId: 's1',
    procedures: { serviceProviderAllowedHours: null, realEstateAgentAllowedHours: null },
    callerRole: null,
  };

  let mockFrequentVisitor: { findByResidentId: jest.Mock; upsertByName: jest.Mock };
  let mockDevice: { findByResidentId: jest.Mock };

  beforeEach(() => {
    mockFrequentVisitor = {
      findByResidentId: jest.fn().mockResolvedValue([]),
      upsertByName: jest.fn(),
    };
    mockDevice = { findByResidentId: jest.fn().mockResolvedValue([]) };

    const mockOccurrence = {
      create: jest.fn(),
      findOpenByResident: jest.fn().mockResolvedValue(null),
    };
    const situatorRepo = new SituatorMockRepository();

    service = new ToolExecutorService(
      mockFrequentVisitor as any,
      { create: jest.fn().mockResolvedValue({ id: 'prereg-1' }) } as any,
      situatorRepo,
      mockDevice as any,
      mockOccurrence as any,
      { get: jest.fn(), set: jest.fn(), delete: jest.fn(), exists: jest.fn() } as any,
    );
  });

  it('[TM-002] AGENT_TOOLS não contém executeResidentBlock', () => {
    expect(AGENT_TOOLS.find((t) => t.name === 'executeResidentBlock')).toBeUndefined();
  });

  it('[TM-003] queryResidentDevice usa context.residentId, ignora input do LLM', async () => {
    mockDevice.findByResidentId.mockResolvedValue([
      { type: 'TAG', serial: 'SN-001', status: 'ACTIVE', estimatedDeliveryAt: new Date() },
    ]);

    const toolCall = { id: 'tc1', name: 'queryResidentDevice', input: { apartmentId: '501' } };

    await service.execute(toolCall as any, ctx as any);

    expect(mockDevice.findByResidentId).toHaveBeenCalledWith('r1', 't1');
  });

  it('[TM-003b] queryResidentDevice — residentId do context prevalece sobre input arbitrário', async () => {
    const ctxAlt = { ...ctx, residentId: 'r-outro' };
    const toolCall = { id: 'tc2', name: 'queryResidentDevice', input: { apartmentId: '999' } };

    await service.execute(toolCall as any, ctxAlt as any);

    expect(mockDevice.findByResidentId).toHaveBeenCalledWith('r-outro', 't1');
    expect(mockDevice.findByResidentId).not.toHaveBeenCalledWith('999', expect.anything());
  });

  it('[FUNC-01] preregisterVisitor VISITOR — happy path — retorna success true e preregistrationId', async () => {
    const toolCall = {
      id: 'tc3',
      name: 'preregisterVisitor',
      input: { visitorType: 'VISITOR', visitorName: 'João Silva' },
    };

    const result = await service.execute(toolCall as any, ctx as any);

    expect(result.success).toBe(true);
    expect((result.data as any).preregistrationId).toEqual(expect.any(String));
  });

  it('[FUNC-03] execute com tool desconhecida — retorna success false com mensagem de erro', async () => {
    const toolCall = { id: 'tc5', name: 'toolInexistente', input: {} };

    const result = await service.execute(toolCall as any, ctx as any);

    expect(result.success).toBe(false);
    expect(result.error).toContain('Unknown tool');
  });
});

describe('sanitizeToolResult — PII_FIELDS expansion [TM-AG-01]', () => {
  it("strips top-level 'name'", () => {
    const result = sanitizeToolResult({ name: 'Ana', id: 'x' }) as any;
    expect(result.name).toBeUndefined();
    expect(result.id).toBe('x');
  });

  it("strips top-level 'visitorName'", () => {
    const result = sanitizeToolResult({ visitorName: 'João', id: 'x' }) as any;
    expect(result.visitorName).toBeUndefined();
    expect(result.id).toBe('x');
  });

  it("strips top-level 'beneficiaryName'", () => {
    const result = sanitizeToolResult({ beneficiaryName: 'Maria', id: 'x' }) as any;
    expect(result.beneficiaryName).toBeUndefined();
    expect(result.id).toBe('x');
  });

  it("strips top-level 'residentName'", () => {
    const result = sanitizeToolResult({ residentName: 'Roberto', id: 'x' }) as any;
    expect(result.residentName).toBeUndefined();
    expect(result.id).toBe('x');
  });

  it("strips top-level 'whatsappJid'", () => {
    const result = sanitizeToolResult({ whatsappJid: '5511@s.whatsapp.net', id: 'x' }) as any;
    expect(result.whatsappJid).toBeUndefined();
    expect(result.id).toBe('x');
  });

  it("strips nested 'resident.name'", () => {
    const result = sanitizeToolResult({ resident: { name: 'Ana', id: 'r1' } }) as any;
    expect(result.resident.name).toBeUndefined();
    expect(result.resident.id).toBe('r1');
  });

  it("strips 'name' from each element of an array of objects", () => {
    const result = sanitizeToolResult([
      { name: 'Ana', id: '1' },
      { name: 'Bob', id: '2' },
    ]) as any[];
    expect(result[0].name).toBeUndefined();
    expect(result[0].id).toBe('1');
    expect(result[1].name).toBeUndefined();
    expect(result[1].id).toBe('2');
  });

  it('passes through primitive values unchanged', () => {
    expect(sanitizeToolResult('hello')).toBe('hello');
    expect(sanitizeToolResult(42)).toBe(42);
    expect(sanitizeToolResult(null)).toBeNull();
  });
});
