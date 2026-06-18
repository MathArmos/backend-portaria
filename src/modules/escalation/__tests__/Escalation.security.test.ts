import EscalationController from '../controllers/EscalationController';
import EscalationService from '../services/EscalationService';
import { AppError } from '../../../lib/errors/AppError';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';
import { authenticate } from '../../../middlewares/authenticate';
import { requireRole } from '../../../middlewares/requireRole';
import { generalRateLimiter } from '../../../middlewares/generalRateLimiter';
import { createEscalationSchema, createReviewSchema } from '../controllers/schemas/EscalationSchema';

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

describe('EscalationController — Security', () => {

  let mockService: jest.Mocked<Pick<EscalationService, 'findById' | 'activate' | 'addReview'>>;
  let controller: EscalationController;

  beforeEach(() => {

    mockService = {
      findById:  jest.fn(),
      activate:  jest.fn(),
      addReview: jest.fn(),
    };

    controller = new EscalationController(
      mockService as unknown as EscalationService,
    );
  });

  // --- 401 tests via authenticate middleware ---

  it('401 — GET /escalations sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('401 — POST /escalations sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('401 — PATCH /escalations/:id/activate sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  // --- 403 test via requireRole middleware ---

  it('403 — activate/resolve/expire com role tenant → requireRole retorna 403', () => {

    const req: any = { role: 'tenant' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['operator', 'quality'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  // --- IDOR tests via controller ---

  it('IDOR — GET /escalations/:id retorna 404 para escalation de outro tenant', async () => {

    mockService.findById.mockRejectedValue(new Error('Escalation not found'));

    const req: any = { params: { id: 'some-escalation-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Escalation not found' });
  });

  it('IDOR — PATCH /escalations/:id/activate retorna 404 para escalation de outro tenant', async () => {

    mockService.activate.mockRejectedValue(new Error('Escalation not found'));

    const req: any = { params: { id: 'some-escalation-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.activate(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Escalation not found' });
  });

  it('IDOR — POST /escalations/:id/review retorna 404 para escalation de outro tenant', async () => {

    mockService.addReview.mockRejectedValue(new Error('Escalation not found'));

    const req: any = {
      params: { id: '550e8400-e29b-41d4-a716-446655440001' },
      body:   { rating: 3 },
      tenantId: 'tenant-B',
    };
    const res = mockResponse();

    await controller.addReview(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Escalation not found' });
  });

  // --- 400 validation tests via Yup schema ---

  it('400 — POST /escalations com campo desconhecido é rejeitado', async () => {

    await expect(
      createEscalationSchema.validate(
        {
          sessionId:      '550e8400-e29b-41d4-a716-446655440001',
          residentId:     '550e8400-e29b-41d4-a716-446655440002',
          reason:         'HIGH_FRUSTRATION',
          contextSummary: 'contexto válido aqui',
          unknownField:   'evil',
        },
        { abortEarly: false, stripUnknown: false },
      ),
    ).rejects.toThrow();
  });

  it('400 — POST /escalations/:id/review com campo desconhecido é rejeitado', async () => {

    await expect(
      createReviewSchema.validate(
        {
          escalationId: '550e8400-e29b-41d4-a716-446655440001',
          rating:       3,
          unknownField: 'evil',
        },
        { abortEarly: false, stripUnknown: false },
      ),
    ).rejects.toThrow();
  });

  // --- generalRateLimiter smoke test ---

  it('generalRateLimiter é uma função (middleware registrado nas rotas)', () => {

    expect(typeof generalRateLimiter).toBe('function');
  });
});

const VALID_CREATE_BODY = {
  sessionId:      '550e8400-e29b-41d4-a716-446655440001',
  residentId:     '550e8400-e29b-41d4-a716-446655440002',
  reason:         'HIGH_FRUSTRATION',
  contextSummary: 'contexto válido aqui',
};

// ─── Service-level: FK cross-tenant → repo.create never called ──────────────

describe('EscalationService — FK cross-tenant validation', () => {

  let mockRepo: { create: jest.Mock };
  let mockValidator: { assertReferences: jest.Mock };
  let service: EscalationService;

  beforeEach(() => {
    mockRepo      = { create: jest.fn() };
    mockValidator = { assertReferences: jest.fn() };
    const noopSessionGateway = { findById: jest.fn(), findOpenByPhone: jest.fn(), create: jest.fn(), updateStatus: jest.fn() };
    const noopReviewScheduler = { schedule: jest.fn() };
    service = new EscalationService(mockRepo as any, mockValidator as any, noopSessionGateway as any, noopReviewScheduler);
  });

  it('create: cross-tenant residentId → AppError 404, repository.create não chamado', async () => {
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Resident not found'));

    await expect(
      service.create({
        tenantId:       'tenant-A',
        residentId:     '00000000-0000-0000-0000-000000000099',
        sessionId:      '550e8400-e29b-41d4-a716-446655440001',
        reason:         'HIGH_FRUSTRATION',
        contextSummary: 'contexto de teste',
      }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  it('create: cross-tenant sessionId → AppError 404, repository.create não chamado', async () => {
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Session not found'));

    await expect(
      service.create({
        tenantId:       'tenant-A',
        residentId:     '550e8400-e29b-41d4-a716-446655440002',
        sessionId:      '00000000-0000-0000-0000-000000000099',
        reason:         'HIGH_FRUSTRATION',
        contextSummary: 'contexto de teste',
      }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });
});

// ─── Controller-level: AppError → 404; happy path → 201 ─────────────────────

describe('EscalationController — FK cross-tenant via HTTP', () => {

  let mockService: jest.Mocked<Pick<EscalationService, 'create'>>;
  let controller: EscalationController;

  beforeEach(() => {
    (ErrorHandler.handle as unknown as jest.Mock).mockImplementation((err: any, res: any) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ error: err.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    });

    mockService = { create: jest.fn() };
    controller  = new EscalationController(mockService as unknown as EscalationService);
  });

  it('cross-tenant residentId em POST /escalations → 404', async () => {
    mockService.create.mockRejectedValue(new AppError(404, 'Resident not found'));

    const req: any = { tenantId: 'tenant-A', body: VALID_CREATE_BODY };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.status).not.toHaveBeenCalledWith(500);
  });

  it('cross-tenant sessionId em POST /escalations → 404', async () => {
    mockService.create.mockRejectedValue(new AppError(404, 'Session not found'));

    const req: any = { tenantId: 'tenant-A', body: VALID_CREATE_BODY };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.status).not.toHaveBeenCalledWith(500);
  });

  it('in-tenant happy path em POST /escalations → 201', async () => {
    const fakeResult: any = {
      id:             'esc-1',
      tenantId:       'tenant-A',
      residentId:     '550e8400-e29b-41d4-a716-446655440002',
      sessionId:      '550e8400-e29b-41d4-a716-446655440001',
      reason:         'HIGH_FRUSTRATION',
      contextSummary: 'contexto válido aqui',
      status:         'PENDING',
      createdAt:      new Date(),
      updatedAt:      new Date(),
    };
    mockService.create.mockResolvedValue(fakeResult);

    const req: any = { tenantId: 'tenant-A', body: VALID_CREATE_BODY };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(mockService.create).toHaveBeenCalledTimes(1);
  });
});
