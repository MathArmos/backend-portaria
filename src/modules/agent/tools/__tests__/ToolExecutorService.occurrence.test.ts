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

describe('ToolExecutorService — Occurrence', () => {
  let service: ToolExecutorService;
  let mockOccurrence: { create: jest.Mock; findOpenByResident: jest.Mock };

  const ctx = {
    tenantId: 't1',
    residentId: 'r1',
    condominiumId: 'c1',
    situatorAccountId: null,
    sessionId: 's1',
    procedures: { serviceProviderAllowedHours: null, realEstateAgentAllowedHours: null },
    callerRole: null,
  };

  const baseInput = {
    beneficiaryName: 'João Silva',
    hasExistingDevice: true,
    blockExisting: true,
    vehicleModel: 'Civic',
    vehicleBrand: 'Honda',
    vehiclePlate: 'ABC-1234',
    vehicleColor: 'Prata',
  };

  beforeEach(() => {
    mockOccurrence = {
      create: jest.fn().mockResolvedValue({ id: 'occ-1' }),
      findOpenByResident: jest.fn().mockResolvedValue(null),
    };

    const mockFrequentVisitor = {
      findByResidentId: jest.fn().mockResolvedValue([]),
      upsertByName: jest.fn(),
    };
    const mockDevice = { findByResidentId: jest.fn().mockResolvedValue([]) };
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

  describe('openControlRequest — happy paths', () => {
    it('placa formato antigo ABC-1234 — retorna success true e occurrenceId occ-1', async () => {
      const result = await service.execute(
        { id: 'tc1', name: 'openControlRequest', input: baseInput } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).occurrenceId).toBe('occ-1');
    });

    it('placa Mercosul ABC1D23 — retorna success true e occurrenceId occ-1', async () => {
      const result = await service.execute(
        {
          id: 'tc2',
          name: 'openControlRequest',
          input: { ...baseInput, vehiclePlate: 'ABC1D23' },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).occurrenceId).toBe('occ-1');
    });

    it('placa minúscula normalizada para uppercase no create', async () => {
      await service.execute(
        {
          id: 'tc3',
          name: 'openControlRequest',
          input: { ...baseInput, vehiclePlate: 'abc-1234' },
        } as any,
        ctx as any,
      );

      const callArg = mockOccurrence.create.mock.calls[0][0];

      expect(callArg.metadata.vehiclePlate).toBe('ABC-1234');
    });
  });

  describe('openControlRequest — invariantes e context', () => {
    it('V3 — hasExistingDevice false força blockExisting false no create', async () => {
      await service.execute(
        {
          id: 'tc4',
          name: 'openControlRequest',
          input: { ...baseInput, hasExistingDevice: false, blockExisting: true },
        } as any,
        ctx as any,
      );

      const callArg = mockOccurrence.create.mock.calls[0][0];

      expect(callArg.metadata.blockExisting).toBe(false);
    });

    it('isolamento de context — tenantId/condominiumId/residentId vêm do ctx, não do input', async () => {
      await service.execute(
        { id: 'tc5', name: 'openControlRequest', input: baseInput } as any,
        ctx as any,
      );

      const callArg = mockOccurrence.create.mock.calls[0][0];

      expect(callArg.tenantId).toBe('t1');
      expect(callArg.condominiumId).toBe('c1');
      expect(callArg.residentId).toBe('r1');
    });

    it('fixture — create chamado com type SOLICITACAO_CONTROLE e createdBy AGENT', async () => {
      await service.execute(
        { id: 'tc6', name: 'openControlRequest', input: baseInput } as any,
        ctx as any,
      );

      const callArg = mockOccurrence.create.mock.calls[0][0];

      expect(callArg.type).toBe('SOLICITACAO_CONTROLE');
      expect(callArg.createdBy).toBe('AGENT');
    });
  });

  describe('openControlRequest — validação de input', () => {
    it('beneficiaryName vazio — success false', async () => {
      const result = await service.execute(
        {
          id: 'tv1',
          name: 'openControlRequest',
          input: { ...baseInput, beneficiaryName: '' },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });

    it('beneficiaryName > 100 chars — success false', async () => {
      const result = await service.execute(
        {
          id: 'tv2',
          name: 'openControlRequest',
          input: { ...baseInput, beneficiaryName: 'A'.repeat(101) },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });

    it('vehicleModel vazio — success false', async () => {
      const result = await service.execute(
        { id: 'tv3', name: 'openControlRequest', input: { ...baseInput, vehicleModel: '' } } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });

    it('vehicleColor > 30 chars — success false', async () => {
      const result = await service.execute(
        {
          id: 'tv4',
          name: 'openControlRequest',
          input: { ...baseInput, vehicleColor: 'A'.repeat(31) },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });

    it('vehiclePlate formato inválido 123-ABCD — success false com erro contendo vehiclePlate', async () => {
      const result = await service.execute(
        {
          id: 'tv5',
          name: 'openControlRequest',
          input: { ...baseInput, vehiclePlate: '123-ABCD' },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('vehiclePlate');
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });

    it('vehiclePlate com 4 letras ABCD1234 — success false', async () => {
      const result = await service.execute(
        {
          id: 'tv6',
          name: 'openControlRequest',
          input: { ...baseInput, vehiclePlate: 'ABCD1234' },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });

    it('hasExistingDevice string "true" em vez de boolean — success false', async () => {
      const result = await service.execute(
        {
          id: 'tv7',
          name: 'openControlRequest',
          input: { ...baseInput, hasExistingDevice: 'true' },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });

    it('blockExisting number 1 em vez de boolean — success false', async () => {
      const result = await service.execute(
        { id: 'tv8', name: 'openControlRequest', input: { ...baseInput, blockExisting: 1 } } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });
  });

  describe('openPedestrianTagRequest — happy paths', () => {
    const baseTagInput = {
      beneficiaryName: 'Maria Silva',
      hasExistingTag: true,
      blockExisting: true,
    };

    it('input válido — retorna success true e occurrenceId occ-1', async () => {
      const result = await service.execute(
        { id: 'tp1', name: 'openPedestrianTagRequest', input: baseTagInput } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).occurrenceId).toBe('occ-1');
    });

    it('V3 invariant — hasExistingTag false força blockExisting false no create', async () => {
      await service.execute(
        {
          id: 'tp2',
          name: 'openPedestrianTagRequest',
          input: { ...baseTagInput, hasExistingTag: false, blockExisting: true },
        } as any,
        ctx as any,
      );

      const callArg = mockOccurrence.create.mock.calls[0][0];

      expect(callArg.metadata.blockExisting).toBe(false);
    });

    it('fixture — create chamado com type SOLICITACAO_TAG_PEDESTRE e createdBy AGENT', async () => {
      await service.execute(
        { id: 'tp3', name: 'openPedestrianTagRequest', input: baseTagInput } as any,
        ctx as any,
      );

      const callArg = mockOccurrence.create.mock.calls[0][0];

      expect(callArg.type).toBe('SOLICITACAO_TAG_PEDESTRE');
      expect(callArg.createdBy).toBe('AGENT');
    });
  });

  describe('openControlRequest — duplicate guard', () => {
    it('returns duplicate when open SOLICITACAO_CONTROLE exists for resident', async () => {
      mockOccurrence.findOpenByResident.mockResolvedValue({ id: 'occ-existing' });

      const mockStateStore = {
        get: jest.fn().mockResolvedValue(JSON.stringify(baseInput)),
        set: jest.fn(),
        delete: jest.fn(),
        exists: jest.fn(),
      } as any;

      service = new ToolExecutorService(
        { findByResidentId: jest.fn().mockResolvedValue([]), upsertByName: jest.fn() } as any,
        { create: jest.fn().mockResolvedValue({ id: 'prereg-1' }) } as any,
        new SituatorMockRepository(),
        { findByResidentId: jest.fn().mockResolvedValue([]) } as any,
        mockOccurrence as any,
        mockStateStore,
      );

      const result = await service.execute(
        { id: 'td1', name: 'openControlRequest', input: baseInput } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).duplicate).toBe(true);
      expect((result.data as any).occurrenceId).toBe('occ-existing');
      expect(mockOccurrence.create).not.toHaveBeenCalled();
      expect(mockStateStore.delete).toHaveBeenCalledWith('t1', `collection:control:${ctx.sessionId}`);
    });

    it('creates new when no open SOLICITACAO_CONTROLE exists for resident', async () => {
      const result = await service.execute(
        { id: 'td2', name: 'openControlRequest', input: baseInput } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).duplicate).toBeUndefined();
      expect(mockOccurrence.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('openPedestrianTagRequest — duplicate guard', () => {
    const baseTagInput = {
      beneficiaryName: 'Maria Silva',
      hasExistingTag: true,
      blockExisting: true,
    };

    it('returns duplicate when open SOLICITACAO_TAG_PEDESTRE exists for resident', async () => {
      mockOccurrence.findOpenByResident.mockResolvedValue({ id: 'tag-existing' });

      const mockStateStore = {
        get: jest.fn().mockResolvedValue(JSON.stringify(baseTagInput)),
        set: jest.fn(),
        delete: jest.fn(),
        exists: jest.fn(),
      } as any;

      service = new ToolExecutorService(
        { findByResidentId: jest.fn().mockResolvedValue([]), upsertByName: jest.fn() } as any,
        { create: jest.fn().mockResolvedValue({ id: 'prereg-1' }) } as any,
        new SituatorMockRepository(),
        { findByResidentId: jest.fn().mockResolvedValue([]) } as any,
        mockOccurrence as any,
        mockStateStore,
      );

      const result = await service.execute(
        { id: 'td3', name: 'openPedestrianTagRequest', input: baseTagInput } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).duplicate).toBe(true);
      expect((result.data as any).occurrenceId).toBe('tag-existing');
      expect(mockOccurrence.create).not.toHaveBeenCalled();
      expect(mockStateStore.delete).toHaveBeenCalledWith('t1', `collection:tag:${ctx.sessionId}`);
    });

    it('creates new when no open SOLICITACAO_TAG_PEDESTRE exists for resident', async () => {
      const result = await service.execute(
        { id: 'td4', name: 'openPedestrianTagRequest', input: baseTagInput } as any,
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).duplicate).toBeUndefined();
      expect(mockOccurrence.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('openPedestrianTagRequest — validação de input', () => {
    const baseTagInput = {
      beneficiaryName: 'Maria Silva',
      hasExistingTag: true,
      blockExisting: true,
    };

    it('beneficiaryName vazio — success false', async () => {
      const result = await service.execute(
        {
          id: 'tv9',
          name: 'openPedestrianTagRequest',
          input: { ...baseTagInput, beneficiaryName: '' },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });

    it('beneficiaryName > 100 chars — success false', async () => {
      const result = await service.execute(
        {
          id: 'tv10',
          name: 'openPedestrianTagRequest',
          input: { ...baseTagInput, beneficiaryName: 'A'.repeat(101) },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });

    it('hasExistingTag string "true" em vez de boolean — success false', async () => {
      const result = await service.execute(
        {
          id: 'tv11',
          name: 'openPedestrianTagRequest',
          input: { ...baseTagInput, hasExistingTag: 'true' },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });

    it('blockExisting number 0 em vez de boolean — success false', async () => {
      const result = await service.execute(
        {
          id: 'tv12',
          name: 'openPedestrianTagRequest',
          input: { ...baseTagInput, blockExisting: 0 },
        } as any,
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(mockOccurrence.create).not.toHaveBeenCalled();
    });
  });
});
