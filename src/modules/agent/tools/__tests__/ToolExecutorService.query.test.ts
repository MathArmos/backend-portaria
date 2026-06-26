import ToolExecutorService from '../services/ToolExecutorService';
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

describe('ToolExecutorService — Query', () => {
  let service: ToolExecutorService;
  let mockOccurrence: { create: jest.Mock; findByResidentId: jest.Mock };
  let mockFrequentVisitor: { findByResidentId: jest.Mock; upsertByName: jest.Mock };
  let mockDevice: { findByResidentId: jest.Mock };

  const ctx = {
    tenantId: 't1',
    residentId: 'r1',
    condominiumId: 'c1',
    situatorAccountId: null,
    sessionId: 's1',
    procedures: { serviceProviderAllowedHours: null, realEstateAgentAllowedHours: null },
    callerRole: null,
    apartment: null,
  };

  beforeEach(() => {
    mockOccurrence = { create: jest.fn(), findByResidentId: jest.fn().mockResolvedValue([]) };
    mockFrequentVisitor = {
      findByResidentId: jest.fn().mockResolvedValue([]),
      upsertByName: jest.fn(),
    };
    mockDevice = { findByResidentId: jest.fn().mockResolvedValue([]) };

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

  describe('queryPendingRequests', () => {
    it('sem ocorrências abertas — data.occurrences é array vazio', async () => {
      mockOccurrence.findByResidentId.mockResolvedValue([]);

      const result = await service.execute(
        { id: 'tq1', name: 'queryPendingRequests', input: {} } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).occurrences).toEqual([]);
    });

    it('ocorrências OPEN e IN_PROGRESS — data.occurrences tem length 2', async () => {
      mockOccurrence.findByResidentId.mockResolvedValue([
        { id: 'oc1', status: 'OPEN' },
        { id: 'oc2', status: 'IN_PROGRESS' },
      ]);

      const result = await service.execute(
        { id: 'tq2', name: 'queryPendingRequests', input: {} } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).occurrences).toHaveLength(2);
    });

    it('filtragem de status fechados — apenas OPEN retornado', async () => {
      mockOccurrence.findByResidentId.mockResolvedValue([
        { id: 'oc1', status: 'OPEN' },
        { id: 'oc2', status: 'RESOLVED' },
        { id: 'oc3', status: 'CLOSED' },
        { id: 'oc4', status: 'CANCELLED' },
      ]);

      const result = await service.execute(
        { id: 'tq3', name: 'queryPendingRequests', input: {} } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).occurrences).toHaveLength(1);
    });

    it('context isolation — occurrenceService.findByResidentId chamado com (r1, t1) do ctx', async () => {
      await service.execute(
        { id: 'tq4', name: 'queryPendingRequests', input: {} } as any,
        ctx as any,
      );

      expect(mockOccurrence.findByResidentId).toHaveBeenCalledWith('r1', 't1');
    });
  });

  describe('queryFrequentVisitors', () => {
    it('sem visitantes — data.visitors é array vazio', async () => {
      mockFrequentVisitor.findByResidentId.mockResolvedValue([]);

      const result = await service.execute(
        { id: 'tq5', name: 'queryFrequentVisitors', input: {} } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).visitors).toEqual([]);
    });

    it('com visitantes — data.visitors deep-equals o retorno do repositório', async () => {
      const visitors = [
        { id: 'fv1', name: 'Carlos' },
        { id: 'fv2', name: 'Ana' },
      ];

      mockFrequentVisitor.findByResidentId.mockResolvedValue(visitors);

      const result = await service.execute(
        { id: 'tq6', name: 'queryFrequentVisitors', input: {} } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).visitors).toEqual(visitors);
    });

    it('context isolation — findByResidentId chamado com (r1, t1) do ctx', async () => {
      await service.execute(
        { id: 'tq7', name: 'queryFrequentVisitors', input: {} } as any,
        ctx as any,
      );

      expect(mockFrequentVisitor.findByResidentId).toHaveBeenCalledWith('r1', 't1');
    });
  });

  describe('queryResidentDevice', () => {
    const activeDevice = {
      type: 'TAG',
      serial: 'TAG-001',
      status: 'ACTIVE',
      estimatedDeliveryAt: new Date(Date.now() - 1000),
    };

    const blockedDevice = {
      type: 'TAG',
      serial: 'TAG-002',
      status: 'BLOCKED',
      estimatedDeliveryAt: new Date(Date.now() - 1000),
    };

    it('context.apartment populado — data.apartment.identifier presente', async () => {
      mockDevice.findByResidentId.mockResolvedValue([activeDevice]);

      const ctxWithApt = {
        ...ctx,
        apartment: { id: 'apt-1', identifier: '101', block: undefined },
      };

      const result = await service.execute(
        { id: 'tq8', name: 'queryResidentDevice', input: {} } as any,
        ctxWithApt as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).apartment.identifier).toBe('101');
    });

    it('context.apartment null — apartment omitido do data', async () => {
      mockDevice.findByResidentId.mockResolvedValue([activeDevice]);

      const result = await service.execute(
        { id: 'tq9', name: 'queryResidentDevice', input: {} } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).apartment).toBeUndefined();
    });

    it('apartment.block null — block omitido do apartment', async () => {
      mockDevice.findByResidentId.mockResolvedValue([activeDevice]);

      const ctxWithApt = { ...ctx, apartment: { id: 'apt-1', identifier: '202', block: null } };

      const result = await service.execute(
        { id: 'tq10', name: 'queryResidentDevice', input: {} } as any,
        ctxWithApt as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).apartment.identifier).toBe('202');
      expect((result.data as any).apartment.block).toBeUndefined();
    });

    it('apartment.block "A" — block incluído no apartment', async () => {
      mockDevice.findByResidentId.mockResolvedValue([activeDevice]);

      const ctxWithApt = { ...ctx, apartment: { id: 'apt-1', identifier: '101', block: 'A' } };

      const result = await service.execute(
        { id: 'tq11', name: 'queryResidentDevice', input: {} } as any,
        ctxWithApt as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).apartment.block).toBe('A');
    });

    it('device BLOCKED — success false, apartment ausente no retorno de escalation', async () => {
      mockDevice.findByResidentId.mockResolvedValue([blockedDevice]);

      const ctxWithApt = { ...ctx, apartment: { id: 'apt-1', identifier: '101' } };

      const result = await service.execute(
        { id: 'tq12', name: 'queryResidentDevice', input: {} } as any,
        ctxWithApt as any,
      );

      expect(result.success).toBe(false);
      expect(result.data).toBeUndefined();
      expect(result.error).toContain('blocked');
    });

    it('sem devices — apartment ainda retornado quando context.apartment populado', async () => {
      mockDevice.findByResidentId.mockResolvedValue([]);

      const ctxWithApt = { ...ctx, apartment: { id: 'apt-1', identifier: '305' } };

      const result = await service.execute(
        { id: 'tq13', name: 'queryResidentDevice', input: {} } as any,
        ctxWithApt as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).message).toBe('No devices registered for this resident.');
      expect((result.data as any).apartment.identifier).toBe('305');
    });
  });
});
