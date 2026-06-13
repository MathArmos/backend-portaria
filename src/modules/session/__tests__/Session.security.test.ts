import SessionController from '../controllers/SessionController';
import SessionService from '../services/SessionService';
import { authenticate } from '../../../middlewares/authenticate';
import { requireRole } from '../../../middlewares/requireRole';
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

describe('SessionController — Security', () => {

  let mockService: { findAll: jest.Mock; findById: jest.Mock; close: jest.Mock };
  let controller: SessionController;

  beforeEach(() => {

    mockService = {
      findAll:  jest.fn(),
      findById: jest.fn(),
      close:    jest.fn(),
    };
    controller = new SessionController(mockService as unknown as SessionService);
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

  it('PATCH /close com role tenant → requireRole retorna 403', () => {

    const req: any = { role: 'tenant' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['operator'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  it('GET /sessions com role tenant → requireRole chama next()', () => {

    const req: any = { role: 'tenant' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['operator', 'tenant'])(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('IDOR — findById com id de outro tenant → 404', async () => {

    mockService.findById.mockRejectedValue(new Error('Session not found.'));

    const req: any = { params: { id: 'session-other-tenant' }, tenantId: 'tenant-a' };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Session not found' });
  });

  it('PATCH /close com body inesperado → 400', async () => {

    const req: any = { params: { id: 'session-id' }, tenantId: 'tenant-a', body: { inject: true } };
    const res = mockResponse();

    await controller.close(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockService.close).not.toHaveBeenCalled();
  });

  it('generalRateLimiter é uma função (middleware registrado)', () => {

    expect(typeof generalRateLimiter).toBe('function');
  });

  it('findAll com tenantId correto → 200 com array', async () => {

    mockService.findAll.mockResolvedValue([]);

    const req: any = { tenantId: 'tenant-a' };
    const res = mockResponse();

    await controller.findAll(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith([]);
  });
});
