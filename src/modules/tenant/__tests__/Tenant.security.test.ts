import TenantController from '../controllers/TenantController';
import TenantService from '../services/TenantService';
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

describe('TenantController — Security', () => {

  let mockService: { create: jest.Mock; findById: jest.Mock; update: jest.Mock; delete: jest.Mock };
  let controller: TenantController;

  beforeEach(() => {

    mockService = {
      create:   jest.fn(),
      findById: jest.fn(),
      update:   jest.fn(),
      delete:   jest.fn(),
    };
    controller = new TenantController(mockService as unknown as TenantService);
  });

  it('rota protegida sem Authorization header → 401', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ message: 'Missing or invalid authorization header' });
    expect(next).not.toHaveBeenCalled();
  });

  it('rota protegida com JWT inválido → 401', () => {

    const req: any = { headers: { authorization: 'Bearer token.invalido.aqui' }, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ message: 'Invalid or expired token' });
  });

  it('role operator em rota de tenant → requireRole retorna 403', () => {

    const req: any = { role: 'operator' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['tenant', 'super_admin'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  it('IDOR — tenantId tenant-a tentando acessar tenant-b → 404', async () => {

    const req: any = { params: { id: 'tenant-b' }, tenantId: 'tenant-a', role: 'tenant' };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Tenant not found' });
    expect(mockService.findById).not.toHaveBeenCalled();
  });

  it('SUPER_ADMIN bypass — pode acessar qualquer tenant → 200', async () => {

    const publicTenant = {
      id: 'tenant-b',
      document: '12345678000100',
      name: 'Tenant B',
      slug: 'tenant-b',
      email: 'b@tenant.com',
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockService.findById.mockResolvedValue(publicTenant);

    const req: any = { params: { id: 'tenant-b' }, tenantId: 'tenant-a', role: 'super_admin' };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(publicTenant);
  });

  it('POST /tenants com senha fraca (< 12 chars) → 400', async () => {

    const req: any = {
      body: {
        name: 'Tenant X',
        document: '12345678000100',
        email: 'x@tenant.com',
        slug: 'tenant-x',
        password: 'Weak1!',
        active: true,
      },
      tenantId: undefined,
      role: undefined,
    };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('POST /tenants com campo desconhecido no body → 400', async () => {

    const req: any = {
      body: {
        name: 'Tenant X',
        document: '12345678000100',
        email: 'x@tenant.com',
        slug: 'tenant-x',
        password: 'StrongPass1!x',
        active: true,
        unknownField: 'injected',
      },
      tenantId: undefined,
      role: undefined,
    };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });
});
