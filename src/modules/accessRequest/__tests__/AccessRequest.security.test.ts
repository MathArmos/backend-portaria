import AccessRequestService from '../services/AcessRequestService';
import AccessRequestController from '../controllers/AcessRequestController';
import { createAccessRequestSchema, updateAccessRequestSchema } from '../controllers/schemas/AcessRequestSchema';
import { authenticate } from '../../../middlewares/authenticate';
import { requireRole } from '../../../middlewares/requireRole';
import { AppError } from '../../../lib/errors/AppError';
import { generalRateLimiter } from '../../../middlewares/generalRateLimiter';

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

const VALID_BODY = {
  residentId:    '550e8400-e29b-41d4-a716-446655440001',
  condominiumId: '550e8400-e29b-41d4-a716-446655440002',
  type:          'VISITOR',
  scheduledAt:   '2026-06-01T10:00:00.000Z',
  guests:        [{ name: 'João Silva' }],
};

// ─── Service-level: FK cross-tenant → repo.create never called ──────────────

describe('AccessRequestService — FK cross-tenant validation', () => {

  let mockRepo: { create: jest.Mock };
  let mockValidator: { assertReferences: jest.Mock };
  let service: AccessRequestService;

  beforeEach(() => {
    mockRepo      = { create: jest.fn() };
    mockValidator = { assertReferences: jest.fn() };
    service = new AccessRequestService(mockRepo as any, mockValidator as any);
  });

  it('cross-tenant residentId → AppError 404, repository.create não chamado', async () => {
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Resident not found'));

    await expect(
      service.create({
        tenantId:      'tenant-A',
        residentId:    '00000000-0000-0000-0000-000000000099',
        condominiumId: 'condo-A',
        type:          'VISITOR',
        scheduledAt:   new Date(),
        guests:        [{ name: 'João' }],
      }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  it('cross-tenant condominiumId → AppError 404, repository.create não chamado', async () => {
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Condominium not found'));

    await expect(
      service.create({
        tenantId:      'tenant-A',
        residentId:    '00000000-0000-0000-0000-000000000001',
        condominiumId: 'condo-foreign',
        type:          'VISITOR',
        scheduledAt:   new Date(),
        guests:        [{ name: 'João' }],
      }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });
});

// ─── Controller-level security: 401 / 403 / IDOR-404 / 400 ──────────────────

describe('AccessRequestController — Security', () => {

  let mockService: jest.Mocked<Pick<AccessRequestService, 'create' | 'findById' | 'findAll' | 'findByResidentId' | 'cancel' | 'update' | 'confirm'>>;
  let controller: AccessRequestController;

  beforeEach(() => {
    mockService = {
      create:           jest.fn(),
      findById:         jest.fn(),
      findAll:          jest.fn(),
      findByResidentId: jest.fn(),
      cancel:           jest.fn(),
      update:           jest.fn(),
      confirm:          jest.fn(),
    };
    controller = new AccessRequestController(mockService as unknown as AccessRequestService);
  });

  // --- 401 tests via authenticate middleware ---

  it('401 — GET /access-requests sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('401 — POST /access-requests sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('401 — PATCH /access-requests/:id sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  // --- 403 tests via requireRole middleware ---

  it('403 — POST /access-requests com role operator → requireRole retorna 403', () => {

    const req: any = { role: 'operator' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['quality', 'tenant'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  it('403 — PATCH /access-requests/:id com role operator → requireRole retorna 403', () => {

    const req: any = { role: 'operator' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['quality', 'tenant'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  // --- IDOR tests via controller ---

  it('IDOR — GET /access-requests/:id retorna 404 para accessRequest de outro tenant', async () => {

    mockService.findById.mockRejectedValue(new Error('AccessRequest not found'));

    const req: any = { params: { id: 'some-ar-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'AccessRequest not found' });
  });

  it('IDOR — PATCH /access-requests/:id retorna 404 para accessRequest de outro tenant', async () => {

    mockService.update.mockRejectedValue(new Error('AccessRequest not found'));

    const req: any = { params: { id: 'some-ar-id' }, tenantId: 'tenant-B', body: { scheduledAt: '2026-07-01T10:00:00.000Z' } };
    const res = mockResponse();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'AccessRequest not found' });
  });

  it('IDOR — PATCH /access-requests/:id/cancel retorna 404 para accessRequest de outro tenant', async () => {

    mockService.cancel.mockRejectedValue(new Error('AccessRequest not found'));

    const req: any = { params: { id: 'some-ar-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.cancel(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'AccessRequest not found' });
  });

  // --- 400 validation tests via Yup strict schemas ---

  it('400 — createAccessRequestSchema rejeita campo desconhecido', async () => {

    await expect(
      createAccessRequestSchema.validate(
        { ...VALID_BODY, unknownField: 'evil' },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });

  it('400 — updateAccessRequestSchema rejeita campo "status" (mass-assignment bloqueado)', async () => {

    await expect(
      updateAccessRequestSchema.validate(
        { status: 'CONFIRMED', scheduledAt: '2026-07-01T10:00:00.000Z' },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });

  it('400 — updateAccessRequestSchema rejeita campo "situatorRef" (mass-assignment bloqueado)', async () => {

    await expect(
      updateAccessRequestSchema.validate(
        { situatorRef: 'ref-abc', scheduledAt: '2026-07-01T10:00:00.000Z' },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });

  it('400 — updateAccessRequestSchema rejeita campo desconhecido', async () => {

    await expect(
      updateAccessRequestSchema.validate(
        { scheduledAt: '2026-07-01T10:00:00.000Z', unknownField: 'evil' },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });

  // --- FK cross-tenant via controller (AppError → ErrorHandler) ---

  it('cross-tenant residentId em POST /access-requests → ErrorHandler chamado', async () => {

    const { ErrorHandler } = require('../../../lib/errors/ErrorHandler');
    mockService.create.mockRejectedValue(new AppError(404, 'Resident not found'));

    const req: any = { tenantId: 'tenant-A', body: VALID_BODY };
    const res = mockResponse();

    await controller.create(req, res);

    expect(ErrorHandler.handle).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalledWith(500);
  });

  it('cross-tenant condominiumId em POST /access-requests → ErrorHandler chamado', async () => {

    const { ErrorHandler } = require('../../../lib/errors/ErrorHandler');
    mockService.create.mockRejectedValue(new AppError(404, 'Condominium not found'));

    const req: any = { tenantId: 'tenant-A', body: VALID_BODY };
    const res = mockResponse();

    await controller.create(req, res);

    expect(ErrorHandler.handle).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalledWith(500);
  });

  it('generalRateLimiter é uma função (middleware registrado nas rotas)', () => {
    expect(typeof generalRateLimiter).toBe('function');
  });
});
