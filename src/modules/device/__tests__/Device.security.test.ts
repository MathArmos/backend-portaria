import DeviceController from '../controllers/DeviceController';
import DeviceService from '../services/DeviceService';
import { AppError } from '../../../lib/errors/AppError';
import { authenticate } from '../../../middlewares/authenticate';
import { requireRole } from '../../../middlewares/requireRole';
import { generalRateLimiter } from '../../../middlewares/generalRateLimiter';
import { createDeviceSchema, updateDeviceSchema } from '../controllers/schemas/DeviceSchema';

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

describe('DeviceController — Security', () => {

  let mockService: jest.Mocked<Pick<DeviceService, 'findById' | 'block'>>;
  let controller: DeviceController;

  beforeEach(() => {

    mockService = {
      findById: jest.fn(),
      block:    jest.fn(),
    };

    controller = new DeviceController(mockService as unknown as DeviceService);
  });

  // --- 401 — authenticate middleware ---

  it('401 — GET /devices sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('401 — POST /devices sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('401 — PATCH /devices/:id/block sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  // --- 403 — requireRole middleware ---

  it('403 — POST /devices com role operator → requireRole retorna 403', () => {

    const req: any = { role: 'operator' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['quality', 'tenant'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  it('403 — PATCH /devices/:id com role operator → requireRole retorna 403', () => {

    const req: any = { role: 'operator' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['quality', 'tenant'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  it('403 PERMITE — PATCH /devices/:id/activate com role operator → next é chamado', () => {

    const req: any = { role: 'operator' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['operator', 'quality', 'tenant'])(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalledWith(403);
  });

  // --- IDOR — controller ---

  it('IDOR — GET /devices/:id de outro tenant → 404', async () => {

    mockService.findById.mockRejectedValue(new Error('Device not found'));

    const req: any = { params: { id: 'some-device-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Device not found' });
  });

  it('IDOR — PATCH /devices/:id/block de outro tenant → 404', async () => {

    mockService.block.mockRejectedValue(new Error('Device not found'));

    const req: any = { params: { id: 'some-device-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.block(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Device not found' });
  });

  // --- Schema rejection — yup strict ---

  it('400 — POST /devices com campo desconhecido → createDeviceSchema rejeita', async () => {

    await expect(
      createDeviceSchema.validate(
        {
          condominiumId:    'a0000000-0000-0000-0000-000000000001',
          apartmentId:      'a0000000-0000-0000-0000-000000000002',
          residentId:       'a0000000-0000-0000-0000-000000000003',
          serial:           'SN-001',
          type:             'TAG',
          deliverySLADays:  3,
          unknownField:     'evil',
        },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });

  it('400 — PATCH /devices/:id com campo desconhecido → updateDeviceSchema rejeita', async () => {

    await expect(
      updateDeviceSchema.validate(
        { deliverySLADays: 5, unknownField: 'evil' },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });

  // --- Smoke test ---

  it('generalRateLimiter é uma função (middleware registrado nas rotas)', () => {

    expect(typeof generalRateLimiter).toBe('function');
  });
});

// ─── Service-level: FK cross-tenant → repo never called ─────────────────────

describe('DeviceService — FK cross-tenant validation', () => {

  const BASE_CREATE = {
    tenantId:        'tenant-A',
    condominiumId:   'condo-A',
    apartmentId:     'apt-A',
    residentId:      'res-A',
    serial:          'SN-T5',
    type:            'TAG' as const,
    deliverySLADays: 3,
  };

  let mockRepo: { create: jest.Mock; findBySerial: jest.Mock; findById: jest.Mock; update: jest.Mock };
  let mockValidator: { assertReferences: jest.Mock };
  let service: DeviceService;

  beforeEach(() => {
    mockRepo = {
      create:        jest.fn(),
      findBySerial:  jest.fn().mockResolvedValue(null),
      findById:      jest.fn(),
      update:        jest.fn(),
    };
    mockValidator = { assertReferences: jest.fn() };
    service = new DeviceService(mockRepo as any, mockValidator as any);
  });

  // --- create ---

  it('create: cross-tenant residentId → AppError 404, repository.create não chamado', async () => {
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Resident not found'));

    await expect(service.create(BASE_CREATE)).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  it('create: cross-tenant condominiumId → AppError 404, repository.create não chamado', async () => {
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Condominium not found'));

    await expect(service.create({ ...BASE_CREATE, condominiumId: 'condo-foreign' })).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  it('create: cross-tenant apartmentId → AppError 404, repository.create não chamado', async () => {
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Apartment not found'));

    await expect(service.create({ ...BASE_CREATE, apartmentId: 'apt-foreign' })).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  // --- update ---

  it('update: cross-tenant residentId → AppError 404, repository.update não chamado', async () => {
    mockRepo.findById.mockResolvedValue({ id: 'dev-1', tenantId: 'tenant-A' });
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Resident not found'));

    await expect(
      service.update('dev-1', 'tenant-A', { residentId: 'res-foreign' }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.update).not.toHaveBeenCalled();
  });

  it('update: cross-tenant apartmentId → AppError 404, repository.update não chamado', async () => {
    mockRepo.findById.mockResolvedValue({ id: 'dev-1', tenantId: 'tenant-A' });
    mockValidator.assertReferences.mockRejectedValue(new AppError(404, 'Apartment not found'));

    await expect(
      service.update('dev-1', 'tenant-A', { apartmentId: 'apt-foreign' }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockRepo.update).not.toHaveBeenCalled();
  });
});
