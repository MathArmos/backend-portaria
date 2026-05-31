import AccessRequestService from '../services/AcessRequestService';
import AccessRequestController from '../controllers/AcessRequestController';
import { AppError } from '../../../lib/errors/AppError';
import { generalRateLimiter } from '../../../middlewares/generalRateLimiter';

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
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
  condominiumId: 'condo-A',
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

// ─── Controller-level: AppError → 404; happy path → 201 ─────────────────────

describe('AccessRequestController — FK cross-tenant via HTTP', () => {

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

  it('cross-tenant residentId em POST /access-requests → 404', async () => {
    mockService.create.mockRejectedValue(new AppError(404, 'Resident not found'));

    const req: any = { tenantId: 'tenant-A', body: VALID_BODY };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Resident not found' });
    expect(res.status).not.toHaveBeenCalledWith(500);
  });

  it('cross-tenant condominiumId em POST /access-requests → 404', async () => {
    mockService.create.mockRejectedValue(new AppError(404, 'Condominium not found'));

    const req: any = { tenantId: 'tenant-A', body: VALID_BODY };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Condominium not found' });
    expect(res.status).not.toHaveBeenCalledWith(500);
  });

  it('in-tenant happy path em POST /access-requests → 201', async () => {
    const fakeResult: any = {
      id:            'ar-1',
      tenantId:      'tenant-A',
      residentId:    '00000000-0000-0000-0000-000000000001',
      condominiumId: 'condo-A',
      type:          'VISITOR',
      status:        'PENDING',
      scheduledAt:   new Date(),
      guests:        [{ id: 'g-1', accessRequestId: 'ar-1', name: 'João Silva', createdAt: new Date() }],
      createdAt:     new Date(),
      updatedAt:     new Date(),
    };
    mockService.create.mockResolvedValue(fakeResult);

    const req: any = { tenantId: 'tenant-A', body: VALID_BODY };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(mockService.create).toHaveBeenCalledTimes(1);
  });

  it('generalRateLimiter é uma função (middleware registrado nas rotas)', () => {
    expect(typeof generalRateLimiter).toBe('function');
  });
});
