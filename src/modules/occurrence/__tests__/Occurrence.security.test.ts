import OccurrenceController from '../controllers/OccurrenceController';
import OccurrenceService from '../services/OccurrenceService';
import InMemoryOccurrenceRepository from '../repositories/in-memory/InMemoryOccurrenceRepository';
import { authenticate } from '../../../middlewares/authenticate';
import { requireRole } from '../../../middlewares/requireRole';
import { generalRateLimiter } from '../../../middlewares/generalRateLimiter';
import { createOccurrenceSchema, executeBlockSchema } from '../controllers/schemas/OccurrenceSchema';
import { AppError } from '../../../lib/errors/AppError';

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
  ErrorHandler: { handle: jest.fn() },
}));

jest.mock('../../../lib/config', () => ({ config: { jwtSecret: 'a'.repeat(32) } }));

const mockResponse = () => {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json   = jest.fn().mockReturnValue(res);
  res.send   = jest.fn().mockReturnValue(res);
  return res;
};

describe('OccurrenceController — Security', () => {

  let repository: InMemoryOccurrenceRepository;
  let mockService: jest.Mocked<Pick<OccurrenceService, 'findById' | 'resolve' | 'create' | 'executeBlock'>>;
  let controller: OccurrenceController;
  let mockValidator: { assertReferences: jest.Mock };

  beforeEach(() => {

    repository = new InMemoryOccurrenceRepository();
    mockValidator = { assertReferences: jest.fn().mockResolvedValue(undefined) };

    mockService = {
      findById:     jest.fn(),
      resolve:      jest.fn(),
      create:       jest.fn(),
      executeBlock: jest.fn(),
    };

    controller = new OccurrenceController(
      mockService as unknown as OccurrenceService,
      {} as any,
    );
  });

  // --- 401 tests via authenticate middleware ---

  it('401 — GET /occurrences sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('401 — POST /occurrences sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('401 — PATCH /occurrences/:id/execute-block sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  // --- 403 test via requireRole middleware ---

  it('403 — execute-block com role tenant → requireRole retorna 403', () => {

    const req: any = { role: 'tenant' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['operator', 'quality'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  // --- GR-5: explicit RBAC on occurrence mutations ---

  const OCCURRENCE_ROLES = ['operator', 'quality', 'tenant'];

  it('403 — GR-5 principal sem papel é rejeitado nas rotas de occurrence', () => {

    const req: any = { role: undefined };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(OCCURRENCE_ROLES)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  it.each(OCCURRENCE_ROLES)('GR-5 — papel "%s" é autorizado nas rotas de occurrence', (role) => {

    const req: any = { role };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(OCCURRENCE_ROLES)(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  // --- IDOR tests via controller ---

  it('IDOR — GET /occurrences/:id retorna 404 para occurrence de outro tenant', async () => {

    mockService.findById.mockRejectedValue(new Error('Occurrence not found'));

    const req: any = { params: { id: 'some-occurrence-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Occurrence not found' });
  });

  it('IDOR — PATCH /occurrences/:id/resolve retorna 404 para occurrence de outro tenant', async () => {

    mockService.resolve.mockRejectedValue(new Error('Occurrence not found'));

    const req: any = { params: { id: 'some-occurrence-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.resolve(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Occurrence not found' });
  });

  // --- 400 validation tests via Yup schema ---

  it('campo desconhecido é descartado pelo schema (não propagado ao serviço)', async () => {

    const result = await createOccurrenceSchema.validate(
      {
        condominiumId: '550e8400-e29b-41d4-a716-446655440000',
        residentId:    'f47ac10b-58cc-4372-a567-0e02b2c3d001',
        type:          'ADMINISTRATIVO_INTERNO',
        createdBy:     'OPERATOR',
        unknownField:  'evil',
      },
      { abortEarly: false },
    );

    expect(result).not.toHaveProperty('unknownField');
  });

  it('400 — PATCH /occurrences/:id/execute-block com situatorPersonId ausente é rejeitado', async () => {

    await expect(
      executeBlockSchema.validate({}, { abortEarly: false }),
    ).rejects.toThrow();
  });

  // --- generalRateLimiter smoke test ---

  it('generalRateLimiter é uma função (middleware registrado nas rotas)', () => {

    expect(typeof generalRateLimiter).toBe('function');
  });
});

// ─── Service-level: FK cross-tenant → repo.create never called ──────────────

describe('OccurrenceService — FK cross-tenant validation', () => {

  let mockRepo: { create: jest.Mock };
  let mockValidator: { assertReferences: jest.Mock };
  let service: OccurrenceService;

  beforeEach(() => {
    mockRepo      = { create: jest.fn() };
    mockValidator = { assertReferences: jest.fn() };
    service = new OccurrenceService(
      mockRepo as any,
      {} as any,
      {} as any,
      mockValidator as any,
      { getReadUrl: jest.fn() } as any,
    );
  });

  const BASE_DTO = {
    tenantId:      'tenant-A',
    residentId:    '00000000-0000-0000-0000-000000000001',
    condominiumId: 'condo-A',
    type:          'ADMINISTRATIVO_INTERNO' as const,
    createdBy:     'OPERATOR' as const,
  };

  it('cross-tenant residentId → AppError 404, repository.create não chamado', async () => {

    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Resident not found'));

    await expect(service.create(BASE_DTO)).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  it('cross-tenant condominiumId → AppError 404, repository.create não chamado', async () => {

    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Condominium not found'));

    await expect(service.create({ ...BASE_DTO, condominiumId: 'condo-foreign' })).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });
});
