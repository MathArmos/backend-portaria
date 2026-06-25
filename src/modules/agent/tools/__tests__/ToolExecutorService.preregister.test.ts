import ToolExecutorService from '../services/ToolExecutorService';
import VisitorPreregistrationService from '../../../visitorPreregistration/services/VisitorPreregistrationService';
import { InMemoryVisitorPreregistrationRepository } from '../../../visitorPreregistration/repositories/in-memory/InMemoryVisitorPreregistrationRepository';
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

describe('ToolExecutorService — preregisterVisitor', () => {
  let service: ToolExecutorService;
  let vpRepo: InMemoryVisitorPreregistrationRepository;
  let vpService: VisitorPreregistrationService;
  let situatorRepo: SituatorMockRepository;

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
    vpRepo = new InMemoryVisitorPreregistrationRepository();
    vpService = new VisitorPreregistrationService(vpRepo);
    situatorRepo = new SituatorMockRepository();

    service = new ToolExecutorService(
      { findByResidentId: jest.fn().mockResolvedValue([]) } as any,
      vpService,
      situatorRepo,
      { findByResidentId: jest.fn().mockResolvedValue([]) } as any,
      { create: jest.fn() } as any,
      { get: jest.fn(), set: jest.fn(), delete: jest.fn(), exists: jest.fn() } as any,
    );
  });

  describe('happy path', () => {
    it('[PRE-01] VISITOR — retorna success true com preregistrationId e persiste no repo', async () => {
      const result = await service.execute(
        {
          id: 'tc1',
          name: 'preregisterVisitor',
          input: { visitorType: 'VISITOR', visitorName: 'João Silva' },
        },
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect((result.data as any).preregistrationId).toEqual(expect.any(String));
      expect((result.data as any).visitorName).toBe('João Silva');
      expect(vpRepo.storage).toHaveLength(1);
      expect(vpRepo.storage[0].type).toBe('VISITOR');
    });

    it('[PRE-02] SERVICE_PROVIDER — type persiste como SERVICE_PROVIDER no repo', async () => {
      const result = await service.execute(
        {
          id: 'tc2',
          name: 'preregisterVisitor',
          input: { visitorType: 'SERVICE_PROVIDER', visitorName: 'Ana Luz' },
        },
        ctx as any,
      );

      expect(result.success).toBe(true);
      expect(vpRepo.storage[0].type).toBe('SERVICE_PROVIDER');
    });

    it('[PRE-03] com document e phone — persiste ambos no repo', async () => {
      await service.execute(
        {
          id: 'tc3',
          name: 'preregisterVisitor',
          input: {
            visitorType: 'VISITOR',
            visitorName: 'Carlos',
            document: '12345678',
            phone: '11999990000',
          },
        },
        ctx as any,
      );

      expect(vpRepo.storage[0].document).toBe('12345678');
      expect(vpRepo.storage[0].phone).toBe('11999990000');
    });

    it('[PRE-04] output shape correto — preregistrationId, visitorName, message', async () => {
      const result = await service.execute(
        {
          id: 'tc4',
          name: 'preregisterVisitor',
          input: { visitorType: 'VISITOR', visitorName: 'Maria' },
        },
        ctx as any,
      );

      expect(result.data).toMatchObject({
        preregistrationId: expect.any(String),
        visitorName: 'Maria',
        message: expect.stringContaining('Maria'),
      });
    });

    it('[PRE-05] multi-tenant — tenantId do context gravado no registro', async () => {
      const ctxTenantA = { ...ctx, tenantId: 'tenantA' };

      await service.execute(
        {
          id: 'tc5',
          name: 'preregisterVisitor',
          input: { visitorType: 'VISITOR', visitorName: 'Paulo' },
        },
        ctxTenantA as any,
      );

      expect(vpRepo.storage[0].tenantId).toBe('tenantA');
    });

    it('[PRE-06] condominiumId e residentId do context gravados no registro', async () => {
      await service.execute(
        {
          id: 'tc6',
          name: 'preregisterVisitor',
          input: { visitorType: 'VISITOR', visitorName: 'Laura' },
        },
        ctx as any,
      );

      expect(vpRepo.storage[0].condominiumId).toBe('c1');
      expect(vpRepo.storage[0].residentId).toBe('r1');
    });
  });

  describe('falha do Situator', () => {
    it('[PRE-07] createPerson lança — retorna success false e NÃO cria VisitorPreregistration', async () => {
      jest.spyOn(situatorRepo, 'createPerson').mockRejectedValueOnce(new Error('timeout'));

      const result = await service.execute(
        {
          id: 'tc7',
          name: 'preregisterVisitor',
          input: { visitorType: 'VISITOR', visitorName: 'Fernanda' },
        },
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(result.error).toEqual(expect.any(String));
      expect(vpRepo.storage).toHaveLength(0);
    });
  });

  describe('validação de input', () => {
    it('[PRE-08] visitorType ausente — success false', async () => {
      const result = await service.execute(
        { id: 'tc8', name: 'preregisterVisitor', input: { visitorName: 'Pedro' } },
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(vpRepo.storage).toHaveLength(0);
    });

    it('[PRE-09] visitorType inválido — success false', async () => {
      const result = await service.execute(
        {
          id: 'tc9',
          name: 'preregisterVisitor',
          input: { visitorType: 'ADMIN', visitorName: 'Pedro' },
        },
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(vpRepo.storage).toHaveLength(0);
    });

    it('[PRE-10] visitorName vazio — success false', async () => {
      const result = await service.execute(
        {
          id: 'tc10',
          name: 'preregisterVisitor',
          input: { visitorType: 'VISITOR', visitorName: '' },
        },
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(vpRepo.storage).toHaveLength(0);
    });

    it('[PRE-11] visitorName com mais de 120 chars — success false', async () => {
      const result = await service.execute(
        {
          id: 'tc11',
          name: 'preregisterVisitor',
          input: { visitorType: 'VISITOR', visitorName: 'A'.repeat(121) },
        },
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(vpRepo.storage).toHaveLength(0);
    });

    it('[PRE-12] visitorName ausente — success false', async () => {
      const result = await service.execute(
        { id: 'tc12', name: 'preregisterVisitor', input: { visitorType: 'VISITOR' } },
        ctx as any,
      );

      expect(result.success).toBe(false);
      expect(vpRepo.storage).toHaveLength(0);
    });
  });
});
