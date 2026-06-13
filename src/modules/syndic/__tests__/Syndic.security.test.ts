import SyndicService from '../services/SyndicService';
import SyndicController from '../controllers/SyndicController';
import { AppError } from '../../../lib/errors/AppError';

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

const BASE_CREATE = {
  tenantId:      'tenant-A',
  condominiumId: 'condo-A',
  residentId:    null,
  phoneNumber:   '+5511999999999',
  role:          'SYNDIC' as const,
  mandateStart:  new Date('2026-01-01'),
  mandateEnd:    null,
};

// ─── Service-level: FK cross-tenant → repo.create never called ──────────────

describe('SyndicService — FK cross-tenant validation', () => {

  let mockRepo: { create: jest.Mock; findById: jest.Mock; update: jest.Mock };
  let mockValidator: { assertReferences: jest.Mock };
  let service: SyndicService;

  beforeEach(() => {
    mockRepo = {
      create:   jest.fn(),
      findById: jest.fn(),
      update:   jest.fn(),
    };
    mockValidator = { assertReferences: jest.fn() };
    service = new SyndicService(mockRepo as any, mockValidator as any);
  });

  // --- create ---

  it('create: cross-tenant condominiumId → AppError 404, repository.create não chamado', async () => {
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Condominium not found'));

    await expect(
      service.create({ ...BASE_CREATE, condominiumId: 'condo-foreign' }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  it('create: cross-tenant residentId → AppError 404, repository.create não chamado', async () => {
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Resident not found'));

    await expect(
      service.create({ ...BASE_CREATE, residentId: '550e8400-e29b-41d4-a716-446655440099' }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  // --- update ---

  it('update: cross-tenant residentId → AppError 404, repository.update não chamado', async () => {
    mockRepo.findById.mockResolvedValue({ id: 'syn-1', tenantId: 'tenant-A' });
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Resident not found'));

    await expect(
      service.update('syn-1', 'tenant-A', { residentId: '550e8400-e29b-41d4-a716-446655440099' }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.update).not.toHaveBeenCalled();
  });
});

// ─── Controller-level: AppError → 404; happy path → 201 ─────────────────────

describe('SyndicController — FK cross-tenant via HTTP', () => {

  let mockService: jest.Mocked<Pick<SyndicService, 'create' | 'update'>>;
  let controller: SyndicController;

  beforeEach(() => {
    mockService = {
      create: jest.fn(),
      update: jest.fn(),
    };
    controller = new SyndicController(mockService as unknown as SyndicService);
  });

  // --- create ---

  it('cross-tenant condominiumId em POST /syndics → 404', async () => {
    mockService.create.mockRejectedValue(new AppError(404, 'Condominium not found'));

    const req: any = {
      tenantId: 'tenant-A',
      body: {
        condominiumId: 'condo-foreign',
        phoneNumber:   '+5511999999999',
        role:          'SYNDIC',
        mandateStart:  '2026-01-01T00:00:00.000Z',
      },
    };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.status).not.toHaveBeenCalledWith(500);
  });

  it('cross-tenant residentId em POST /syndics → 404', async () => {
    mockService.create.mockRejectedValue(new AppError(404, 'Resident not found'));

    const req: any = {
      tenantId: 'tenant-A',
      body: {
        condominiumId: 'condo-A',
        residentId:    '550e8400-e29b-41d4-a716-446655440099',
        phoneNumber:   '+5511999999999',
        role:          'SYNDIC',
        mandateStart:  '2026-01-01T00:00:00.000Z',
      },
    };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.status).not.toHaveBeenCalledWith(500);
  });

  it('in-tenant happy path em POST /syndics → 201', async () => {
    const fakeSyndic: any = {
      id:            'syn-1',
      tenantId:      'tenant-A',
      condominiumId: 'condo-A',
      residentId:    null,
      phoneNumber:   '+5511999999999',
      role:          'SYNDIC',
      mandateStart:  new Date('2026-01-01'),
      mandateEnd:    null,
      createdAt:     new Date(),
      updatedAt:     new Date(),
    };
    mockService.create.mockResolvedValue(fakeSyndic);

    const req: any = {
      tenantId: 'tenant-A',
      body: {
        condominiumId: 'condo-A',
        phoneNumber:   '+5511999999999',
        role:          'SYNDIC',
        mandateStart:  '2026-01-01T00:00:00.000Z',
      },
    };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(mockService.create).toHaveBeenCalledTimes(1);
  });

  // --- update ---

  it('cross-tenant residentId em PATCH /syndics/:id → 404', async () => {
    mockService.update.mockRejectedValue(new AppError(404, 'Resident not found'));

    const req: any = {
      params:   { id: 'syn-1' },
      tenantId: 'tenant-A',
      body:     { residentId: '550e8400-e29b-41d4-a716-446655440099' },
    };
    const res = mockResponse();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.status).not.toHaveBeenCalledWith(500);
  });
});
