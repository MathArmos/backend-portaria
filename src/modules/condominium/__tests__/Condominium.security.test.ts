import CondominiumController from '../controllers/CondominiumController';
import CondominiumRulesController from '../controllers/CondominiumRulesController';
import CondominiumService from '../services/CondomiumService';
import CondominiumRulesService from '../services/CondominiumRulesService';
import { createCondominiumSchema, updateCondominiumSchema } from '../controllers/schemas/CondominiumSchema';
import { createCondominiumRulesSchema, updateCondominiumRulesSchema } from '../controllers/schemas/CondominiumRulesSchema';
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

// ─── CondominiumController ────────────────────────────────────────────────────

describe('CondominiumController — Security', () => {

  let mockService: jest.Mocked<Pick<CondominiumService, 'findById' | 'update' | 'delete' | 'create'>>;
  let controller: CondominiumController;

  beforeEach(() => {

    mockService = {
      findById: jest.fn(),
      update:   jest.fn(),
      delete:   jest.fn(),
      create:   jest.fn(),
    };

    controller = new CondominiumController(mockService as unknown as CondominiumService);
  });

  // --- 401 tests via authenticate middleware ---

  it('401 — GET /condominiums/:id sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('401 — PUT /condominiums/:id sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  // --- 403 test via requireRole middleware (writes restricted to quality/tenant) ---

  it('403 — POST /condominiums com role operator → requireRole retorna 403', () => {

    const req: any = { role: 'operator' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['quality', 'tenant'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  // --- IDOR tests via controller ---

  it('IDOR — GET /condominiums/:id retorna 404 para condominium de outro tenant', async () => {

    mockService.findById.mockRejectedValue(new Error('Condominium not found'));

    const req: any = { params: { id: 'some-condo-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Condominium not found' });
  });

  it('IDOR — PUT /condominiums/:id retorna 404 para condominium de outro tenant', async () => {

    mockService.update.mockRejectedValue(new Error('Condominium not found'));

    const req: any = { params: { id: 'some-condo-id' }, tenantId: 'tenant-B', body: { name: 'New Name' } };
    const res = mockResponse();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Condominium not found' });
  });

  it('IDOR — DELETE /condominiums/:id retorna 404 para condominium de outro tenant', async () => {

    mockService.delete.mockRejectedValue(new Error('Condominium not found'));

    const req: any = { params: { id: 'some-condo-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.delete(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Condominium not found' });
  });

  // --- 400 validation tests via Yup schema (strict — unknown field rejected) ---

  it('400 — createCondominiumSchema rejeita campo desconhecido', async () => {

    await expect(
      createCondominiumSchema.validate(
        { name: 'Residencial Flores', unknownField: 'evil' },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });

  it('400 — updateCondominiumSchema rejeita campo desconhecido', async () => {

    await expect(
      updateCondominiumSchema.validate(
        { name: 'Residencial Flores', unknownField: 'evil' },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });
});

// ─── CondominiumRulesController ───────────────────────────────────────────────

describe('CondominiumRulesController — Security', () => {

  let mockService: jest.Mocked<Pick<CondominiumRulesService, 'findByCondominiumId' | 'update' | 'delete' | 'create'>>;
  let controller: CondominiumRulesController;

  beforeEach(() => {

    mockService = {
      findByCondominiumId: jest.fn(),
      update:              jest.fn(),
      delete:              jest.fn(),
      create:              jest.fn(),
    };

    controller = new CondominiumRulesController(mockService as unknown as CondominiumRulesService);
  });

  // --- 401 test via authenticate middleware ---

  it('401 — GET /condominium-rules/:condominiumId sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  // --- 403 test via requireRole middleware (writes restricted to quality/tenant) ---

  it('403 — POST /condominium-rules com role operator → requireRole retorna 403', () => {

    const req: any = { role: 'operator' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['quality', 'tenant'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  // --- IDOR tests via controller ---

  it('IDOR — GET /condominium-rules/:condominiumId retorna 404 para rules de outro tenant', async () => {

    mockService.findByCondominiumId.mockRejectedValue(new Error('Condominium rules not found'));

    const req: any = { params: { condominiumId: 'some-condo-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.findByCondominiumId(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Condominium rules not found' });
  });

  it('IDOR — PUT /condominium-rules/:condominiumId retorna 404 para rules de outro tenant', async () => {

    mockService.update.mockRejectedValue(new Error('Condominium rules not found'));

    const req: any = { params: { condominiumId: 'some-condo-id' }, tenantId: 'tenant-B', body: {} };
    const res = mockResponse();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Condominium rules not found' });
  });

  it('IDOR — DELETE /condominium-rules/:condominiumId retorna 404 para rules de outro tenant', async () => {

    mockService.delete.mockRejectedValue(new Error('Condominium rules not found'));

    const req: any = { params: { condominiumId: 'some-condo-id' }, tenantId: 'tenant-B' };
    const res = mockResponse();

    await controller.delete(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Condominium rules not found' });
  });

  it('IDOR — POST /condominium-rules com condominiumId de outro tenant retorna 404', async () => {

    mockService.create.mockRejectedValue(new Error('Condominium not found'));

    const req: any = {
      params: {},
      tenantId: 'tenant-B',
      body: {
        condominiumId: 'foreign-condo-id',
        requiresVisitorDocument: false,
        requiresProviderDocument: true,
        allowsRemoteAuthorization: true,
      },
    };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Condominium not found' });
  });

  // --- 400 validation tests via Yup schema (strict — unknown field rejected) ---

  it('400 — createCondominiumRulesSchema rejeita campo desconhecido', async () => {

    await expect(
      createCondominiumRulesSchema.validate(
        {
          condominiumId: 'f47ac10b-58cc-4372-a567-0e02b2c3d001',
          requiresVisitorDocument: false,
          requiresProviderDocument: true,
          allowsRemoteAuthorization: true,
          unknownField: 'evil',
        },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });

  it('400 — updateCondominiumRulesSchema rejeita campo desconhecido', async () => {

    await expect(
      updateCondominiumRulesSchema.validate(
        { requiresVisitorDocument: false, unknownField: 'evil' },
        { abortEarly: false },
      ),
    ).rejects.toThrow();
  });
});
