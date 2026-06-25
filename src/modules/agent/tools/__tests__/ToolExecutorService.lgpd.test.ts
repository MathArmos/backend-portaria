import { sanitizeToolResult } from '../services/ToolExecutorService';
import ToolExecutorService from '../services/ToolExecutorService';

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

describe('sanitizeToolResult', () => {
  it('[C02-a] remove campos PII do nível raiz (cpf, email, phone)', () => {
    const input = {
      success: true,
      data: { cpf: '123', email: 'a@b.com', phone: '119', alias: 'Anna' },
    };

    const result = sanitizeToolResult(input) as any;

    expect(result.data.cpf).toBeUndefined();
    expect(result.data.email).toBeUndefined();
    expect(result.data.phone).toBeUndefined();
    expect(result.data.alias).toBe('Anna');
  });

  it('[C02-b] remove campo "document"', () => {
    const input = { document: 'RG123', id: 'abc' };

    const result = sanitizeToolResult(input) as any;

    expect(result.document).toBeUndefined();
    expect(result.id).toBe('abc');
  });

  it('[C02-c] sanitiza recursivamente objetos aninhados', () => {
    const input = { outer: { inner: { cpf: 'secret', value: 42 } } };

    const result = sanitizeToolResult(input) as any;

    expect(result.outer.inner.cpf).toBeUndefined();
    expect(result.outer.inner.value).toBe(42);
  });

  it('[C02-d] sanitiza arrays de objetos', () => {
    const input = [
      { cpf: '123', id: '1' },
      { email: 'x@y.com', id: '2' },
    ];

    const result = sanitizeToolResult(input) as any[];

    expect(result[0].cpf).toBeUndefined();
    expect(result[0].id).toBe('1');
    expect(result[1].email).toBeUndefined();
    expect(result[1].id).toBe('2');
  });

  it('[C02-e] retorna primitivos sem alteração', () => {
    expect(sanitizeToolResult('hello')).toBe('hello');
    expect(sanitizeToolResult(42)).toBe(42);
    expect(sanitizeToolResult(null)).toBeNull();
  });
});

describe('ToolExecutorService — LGPD', () => {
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

  beforeEach(() => {
    const mockFrequentVisitor = {
      findByResidentId: jest.fn().mockResolvedValue([]),
      upsertByName: jest.fn(),
    };
    const mockSituator = { registerAccess: jest.fn(), getCondominiumProcedures: jest.fn() };
    const mockDevice = { findByResidentId: jest.fn().mockResolvedValue([]) };
    const mockOccurrence = {
      create: jest.fn(),
      findOpenByResident: jest.fn().mockResolvedValue(null),
    };

    service = new ToolExecutorService(
      mockFrequentVisitor as any,
      { create: jest.fn().mockResolvedValue({ id: 'prereg-1' }) } as any,
      mockSituator as any,
      mockDevice as any,
      mockOccurrence as any,
      { get: jest.fn(), set: jest.fn(), delete: jest.fn(), exists: jest.fn() } as any,
    );
  });

  it('[TM-005] execute() com input vazio — retorna ToolResult de erro sem lançar exceção', async () => {
    const toolCall = { id: 'tc1', name: 'preregisterVisitor', input: {} };

    const result = await service.execute(toolCall as any, ctx as any);

    expect(result.success).toBe(false);
    expect(result.error).toContain('Missing required parameters');
  });
});
