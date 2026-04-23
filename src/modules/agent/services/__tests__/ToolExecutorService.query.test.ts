import ToolExecutorService from '../ToolExecutorService';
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
  let mockTicket: { findByResidentId: jest.Mock };
  let mockFrequentVisitor: { findByResidentId: jest.Mock; upsertByName: jest.Mock };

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

    mockTicket = { findByResidentId: jest.fn().mockResolvedValue([]) };
    mockFrequentVisitor = { findByResidentId: jest.fn().mockResolvedValue([]), upsertByName: jest.fn() };

    const mockOccurrence = { create: jest.fn() };
    const mockDevice = { findByResidentId: jest.fn().mockResolvedValue([]) };
    const situatorRepo = new SituatorMockRepository();

    service = new ToolExecutorService(
      mockFrequentVisitor as any,
      situatorRepo,
      mockDevice as any,
      mockOccurrence as any,
      mockTicket as any,
      { get: jest.fn(), set: jest.fn(), del: jest.fn() } as any,
    );
  });

  describe('queryPendingRequests', () => {

    it('sem tickets abertos — data.tickets é array vazio', async () => {

      mockTicket.findByResidentId.mockResolvedValue([]);

      const result = await service.execute({ id: 'tq1', name: 'queryPendingRequests', input: {} } as any, ctx as any);

      expect(result.success).toBe(true);
      expect((result.data as any).tickets).toEqual([]);
    });

    it('todos tickets abertos — data.tickets tem length 2', async () => {

      mockTicket.findByResidentId.mockResolvedValue([
        { id: 'tk1', status: 'PENDING' },
        { id: 'tk2', status: 'IN_PROGRESS' },
      ]);

      const result = await service.execute({ id: 'tq2', name: 'queryPendingRequests', input: {} } as any, ctx as any);

      expect(result.success).toBe(true);
      expect((result.data as any).tickets).toHaveLength(2);
    });

    it('filtragem de status fechados — apenas PENDING retornado', async () => {

      mockTicket.findByResidentId.mockResolvedValue([
        { id: 'tk1', status: 'PENDING' },
        { id: 'tk2', status: 'CLOSED' },
        { id: 'tk3', status: 'CANCELLED' },
        { id: 'tk4', status: 'RESOLVED' },
      ]);

      const result = await service.execute({ id: 'tq3', name: 'queryPendingRequests', input: {} } as any, ctx as any);

      expect(result.success).toBe(true);
      expect((result.data as any).tickets).toHaveLength(1);
    });

    it('context isolation — findByResidentId chamado com (t1, r1) do ctx', async () => {

      await service.execute({ id: 'tq4', name: 'queryPendingRequests', input: {} } as any, ctx as any);

      expect(mockTicket.findByResidentId).toHaveBeenCalledWith('t1', 'r1');
    });
  });

  describe('queryFrequentVisitors', () => {

    it('sem visitantes — data.visitors é array vazio', async () => {

      mockFrequentVisitor.findByResidentId.mockResolvedValue([]);

      const result = await service.execute({ id: 'tq5', name: 'queryFrequentVisitors', input: {} } as any, ctx as any);

      expect(result.success).toBe(true);
      expect((result.data as any).visitors).toEqual([]);
    });

    it('com visitantes — data.visitors deep-equals o retorno do repositório', async () => {

      const visitors = [{ id: 'fv1', name: 'Carlos' }, { id: 'fv2', name: 'Ana' }];

      mockFrequentVisitor.findByResidentId.mockResolvedValue(visitors);

      const result = await service.execute({ id: 'tq6', name: 'queryFrequentVisitors', input: {} } as any, ctx as any);

      expect(result.success).toBe(true);
      expect((result.data as any).visitors).toEqual(visitors);
    });

    it('context isolation — findByResidentId chamado com (r1, t1) do ctx', async () => {

      await service.execute({ id: 'tq7', name: 'queryFrequentVisitors', input: {} } as any, ctx as any);

      expect(mockFrequentVisitor.findByResidentId).toHaveBeenCalledWith('r1', 't1');
    });
  });
});
