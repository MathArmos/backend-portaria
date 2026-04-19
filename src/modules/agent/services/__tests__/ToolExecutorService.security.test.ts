import { AGENT_TOOLS } from '../../tools/ToolDefinitions';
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

    mockFrequentVisitor = { findByResidentId: jest.fn().mockResolvedValue([]), upsertByName: jest.fn() };
    mockDevice = { findByResidentId: jest.fn().mockResolvedValue([]) };

    const mockOccurrence = { create: jest.fn() };
    const mockTicket = { findByResidentId: jest.fn().mockResolvedValue([]) };
    const situatorRepo = new SituatorMockRepository();

    service = new ToolExecutorService(
      mockFrequentVisitor as any,
      situatorRepo,
      mockDevice as any,
      mockOccurrence as any,
      mockTicket as any,
    );
  });

  it('[TM-002] AGENT_TOOLS não contém executeResidentBlock', () => {

    expect(AGENT_TOOLS.find(t => t.name === 'executeResidentBlock')).toBeUndefined();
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

  it('[FUNC-01] registerAccess VISITOR — happy path — retorna success true e situatorRef', async () => {

    const toolCall = {
      id: 'tc3',
      name: 'registerAccess',
      input: { visitorType: 'VISITOR', visitorName: 'João Silva', unit: 'Apto 101' },
    };

    const result = await service.execute(toolCall as any, ctx as any);

    expect(result.success).toBe(true);
    expect((result.data as any).situatorRef).toEqual(expect.any(String));
  });

  it('[FUNC-02] registerAccess GUEST_LIST com visitante não cadastrado — retorna success false', async () => {

    mockFrequentVisitor.findByResidentId.mockResolvedValue([]);

    const toolCall = {
      id: 'tc4',
      name: 'registerAccess',
      input: { visitorType: 'GUEST_LIST', visitorName: 'Desconhecido', unit: 'Apto 101' },
    };

    const result = await service.execute(toolCall as any, ctx as any);

    expect(result.success).toBe(false);
    expect(result.error).toContain('not in the resident');
  });

  it('[FUNC-03] execute com tool desconhecida — retorna success false com mensagem de erro', async () => {

    const toolCall = { id: 'tc5', name: 'toolInexistente', input: {} };

    const result = await service.execute(toolCall as any, ctx as any);

    expect(result.success).toBe(false);
    expect(result.error).toContain('Unknown tool');
  });
});
