import ToolExecutorService from '../services/ToolExecutorService';

jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../../database/prisma', () => ({
  prisma: { action: { create: jest.fn().mockResolvedValue({}) } },
}));

describe('ToolExecutorService — Collection Flow', () => {
  let service: ToolExecutorService;
  let mockStateStore: { get: jest.Mock; set: jest.Mock; delete: jest.Mock; exists: jest.Mock };
  let mockOccurrence: { create: jest.Mock; findOpenByResident: jest.Mock };

  const ctx = {
    tenantId: 't1',
    residentId: 'r1',
    condominiumId: 'c1',
    situatorAccountId: null,
    sessionId: 'sess-123',
    procedures: { serviceProviderAllowedHours: null, realEstateAgentAllowedHours: null },
    callerRole: null,
  };

  beforeEach(() => {
    mockStateStore = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
      exists: jest.fn().mockResolvedValue(false),
    };

    mockOccurrence = {
      create: jest.fn().mockResolvedValue({ id: 'occ-1' }),
      findOpenByResident: jest.fn().mockResolvedValue(null),
    };

    service = new ToolExecutorService(
      { findByResidentId: jest.fn().mockResolvedValue([]) } as any,
      { create: jest.fn().mockResolvedValue({ id: 'prereg-1' }) } as any,
      { registerAccess: jest.fn() } as any,
      { findByResidentId: jest.fn().mockResolvedValue([]) } as any,
      mockOccurrence as any,
      mockStateStore as any,
    );
  });

  it('[COL-T1] initiateControlRequest — escreve estado inicial no Redis e retorna bypassLLM: true', async () => {
    const result = await service.execute(
      { id: 'tc1', name: 'initiateControlRequest', input: {} },
      ctx as any,
    );

    expect(result.success).toBe(true);
    expect(result.data?.bypassLLM).toBe(true);
    expect(result.data?.sent).toBe('control_template');
    expect(mockStateStore.set).toHaveBeenCalledWith(
      't1',
      'collection:control:sess-123',
      JSON.stringify({}),
      14400,
    );
  });

  it('[COL-T2] initiatePedestrianTagRequest — escreve estado inicial no Redis e retorna tag_template', async () => {
    const result = await service.execute(
      { id: 'tc2', name: 'initiatePedestrianTagRequest', input: {} },
      ctx as any,
    );

    expect(result.success).toBe(true);
    expect(result.data?.bypassLLM).toBe(true);
    expect(result.data?.sent).toBe('tag_template');
    expect(mockStateStore.set).toHaveBeenCalledWith(
      't1',
      'collection:tag:sess-123',
      JSON.stringify({}),
      14400,
    );
  });

  it('[COL-T3] openControlRequest com 4 de 7 campos — retorna complete: false com campos ausentes', async () => {
    const input = {
      beneficiaryName: 'Maria',
      hasExistingDevice: true,
      blockExisting: true,
      vehicleModel: 'Civic',
    };

    const result = await service.execute(
      { id: 'tc3', name: 'openControlRequest', input },
      ctx as any,
    );

    expect(result.success).toBe(true);
    expect(result.data?.complete).toBe(false);
    expect(result.data?.missing).toEqual(
      expect.arrayContaining(['vehicleBrand', 'vehiclePlate', 'vehicleColor']),
    );
    expect(mockStateStore.set).toHaveBeenCalledWith(
      't1',
      'collection:control:sess-123',
      expect.stringContaining('"beneficiaryName":"Maria"'),
      14400,
    );
  });

  it('[COL-T4] openControlRequest com todos os 7 campos — cria ocorrência SOLICITACAO_CONTROLE e limpa Redis', async () => {
    const input = {
      beneficiaryName: 'Maria',
      hasExistingDevice: true,
      blockExisting: true,
      vehicleModel: 'Civic',
      vehicleBrand: 'Honda',
      vehiclePlate: 'ABC1234',
      vehicleColor: 'Prata',
    };

    const result = await service.execute(
      { id: 'tc4', name: 'openControlRequest', input },
      ctx as any,
    );

    expect(result.success).toBe(true);
    expect(result.data?.occurrenceId).toBe('occ-1');
    expect(mockOccurrence.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'SOLICITACAO_CONTROLE' }),
    );
    expect(mockStateStore.delete).toHaveBeenCalledWith('t1', 'collection:control:sess-123');
  });

  it('[COL-T5] openControlRequest — auto-resolve blockExisting: false quando hasExistingDevice: false', async () => {
    const input = {
      beneficiaryName: 'Maria',
      hasExistingDevice: false,
      vehicleModel: 'Civic',
      vehicleBrand: 'Honda',
      vehiclePlate: 'ABC1234',
      vehicleColor: 'Prata',
    };

    const result = await service.execute(
      { id: 'tc5', name: 'openControlRequest', input },
      ctx as any,
    );

    expect(result.success).toBe(true);
    expect(result.data?.occurrenceId).toBe('occ-1');
    expect(mockStateStore.set).toHaveBeenCalledWith(
      't1',
      'collection:control:sess-123',
      expect.stringContaining('"blockExisting":false'),
      14400,
    );
    expect(mockOccurrence.create).toHaveBeenCalled();
    expect(mockStateStore.delete).toHaveBeenCalledWith('t1', 'collection:control:sess-123');
  });

  it('[COL-T6] openPedestrianTagRequest com 2 de 3 campos — retorna complete: false', async () => {
    const input = {
      beneficiaryName: 'Maria',
      hasExistingTag: true,
    };

    const result = await service.execute(
      { id: 'tc6', name: 'openPedestrianTagRequest', input },
      ctx as any,
    );

    expect(result.success).toBe(true);
    expect(result.data?.complete).toBe(false);
    expect(result.data?.missing).toEqual(expect.arrayContaining(['blockExisting']));
  });

  it('[COL-T7] openPedestrianTagRequest com todos os 3 campos — cria ocorrência SOLICITACAO_TAG_PEDESTRE e limpa Redis', async () => {
    const input = {
      beneficiaryName: 'Maria',
      hasExistingTag: true,
      blockExisting: true,
    };

    const result = await service.execute(
      { id: 'tc7', name: 'openPedestrianTagRequest', input },
      ctx as any,
    );

    expect(result.success).toBe(true);
    expect(result.data?.occurrenceId).toBe('occ-1');
    expect(mockOccurrence.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'SOLICITACAO_TAG_PEDESTRE' }),
    );
    expect(mockStateStore.delete).toHaveBeenCalledWith('t1', 'collection:tag:sess-123');
  });
});
