import ResidentController from '../controllers/ResidentController';
import ResidentService from '../services/ResidentService';
import { createResidentSchema, updateResidentSchema } from '../controllers/schemas/residentSchemas';
import { authenticate } from '../../../middlewares/authenticate';
import { requireRole } from '../../../middlewares/requireRole';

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

describe('ResidentController — Security', () => {

  let mockService: jest.Mocked<Pick<ResidentService, 'findById' | 'update' | 'delete' | 'create'>>;
  let controller: ResidentController;

  beforeEach(() => {

    mockService = {
      findById: jest.fn(),
      update:   jest.fn(),
      delete:   jest.fn(),
      create:   jest.fn(),
    };

    controller = new ResidentController(mockService as unknown as ResidentService);
  });

  // --- 401 tests via authenticate middleware ---

  it('401 — GET /residents/:id sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('401 — PUT /residents/:id sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  // --- 403 test via requireRole middleware (writes restricted to quality/tenant) ---

  it('403 — POST /residents com role operator → requireRole retorna 403', () => {

    const req: any = { role: 'operator' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['quality', 'tenant'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  // --- IDOR tests via controller ---

  it('IDOR — GET /residents/:id retorna 404 para resident de outro tenant', async () => {

    mockService.findById.mockRejectedValue(new Error('Resident not found'));

    const req: any = { params: { id: 'some-resident-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Resident not found' });
  });

  it('IDOR — PUT /residents/:id retorna 404 para resident de outro tenant', async () => {

    mockService.update.mockRejectedValue(new Error('Resident not found'));

    const req: any = { params: { id: 'some-resident-id' }, tenantId: 'tenant-B', body: { name: 'New Name' } };
    const res = mockResponse();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Resident not found' });
  });

  it('IDOR — DELETE /residents/:id retorna 404 para resident de outro tenant', async () => {

    mockService.delete.mockRejectedValue(new Error('Resident not found'));

    const req: any = { params: { id: 'some-resident-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.delete(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Resident not found' });
  });

  // --- 400 validation tests via Yup schema (strict — unknown field rejected) ---

  it('400 — createResidentSchema rejeita campo desconhecido', async () => {

    await expect(
      createResidentSchema.validate(
        {
          condominiumId: 'f47ac10b-58cc-4372-a567-0e02b2c3d001',
          apartmentId:   'f47ac10b-58cc-4372-a567-0e02b2c3d002',
          name:          'Valid Name',
          phone:         '5511999998888',
          unknownField:  'evil',
        },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });

  it('400 — updateResidentSchema rejeita campo desconhecido', async () => {

    await expect(
      updateResidentSchema.validate(
        { name: 'Valid Name', unknownField: 'evil' },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });
});
