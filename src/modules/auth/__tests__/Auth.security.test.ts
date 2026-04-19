import AuthController from '../controllers/AuthController';
import AuthService from '../services/AuthService';
import { authenticate } from '../../../middlewares/authenticate';
import logger from '../../../lib/logger';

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
  res.type   = jest.fn().mockReturnValue(res);
  return res;
};

describe('AuthController — Security', () => {

  let mockService: { login: jest.Mock; loginOperator: jest.Mock };
  let controller: AuthController;

  beforeEach(() => {

    mockService = { login: jest.fn(), loginOperator: jest.fn() };
    controller = new AuthController(mockService as unknown as AuthService);
  });

  it('login com credenciais inválidas → 401', async () => {

    mockService.login.mockRejectedValue(new Error('Invalid credentials'));
    const req: any = { body: { email: 'a@b.com', password: '123456' }, ip: '127.0.0.1' };
    const res = mockResponse();

    await controller.login(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ message: 'Invalid credentials' });
  });

  it('login com tenant inativo → 401 (mesma mensagem por design — não revela existência)', async () => {

    mockService.login.mockRejectedValue(new Error('Invalid credentials'));
    const req: any = { body: { email: 'inactive@b.com', password: 'Senha123!' }, ip: '127.0.0.1' };
    const res = mockResponse();

    await controller.login(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('login com campo desconhecido no body → 400', async () => {

    const req: any = { body: { email: 'a@b.com', password: 'Senha123!', rememberMe: true }, ip: '127.0.0.1' };
    const res = mockResponse();

    await controller.login(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('login com senha acima de 72 chars → 400', async () => {

    const req: any = { body: { email: 'a@b.com', password: 'A'.repeat(73) }, ip: '127.0.0.1' };
    const res = mockResponse();

    await controller.login(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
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

  it('[C08-a] login bem-sucedido → logger.info com event: auth_success e IP', async () => {

    (logger.info as jest.Mock).mockClear();
    mockService.login.mockResolvedValue({ token: 'jwt-xxx', tenantId: 'tenant-1' });
    const req: any = { body: { email: 'a@b.com', password: '123456' }, ip: '10.0.0.1' };
    const res = mockResponse();

    await controller.login(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(logger.info as jest.Mock).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'auth_success', ip: '10.0.0.1' }),
      expect.any(String),
    );
  });

  it('[C08-b] loginOperator bem-sucedido → logger.info com event: auth_success', async () => {

    (logger.info as jest.Mock).mockClear();
    mockService.loginOperator.mockResolvedValue({ token: 'jwt-op', operatorId: 'op-1' });
    const req: any = { body: { tenantId: '550e8400-e29b-41d4-a716-446655440000', email: 'op@b.com', password: 'Senha123!' }, ip: '10.0.0.1' };
    const res = mockResponse();

    await controller.loginOperator(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(logger.info as jest.Mock).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'auth_success' }),
      expect.any(String),
    );
  });

  it('[C08-c] login com falha — logger.warn com emailHash (sem email em claro)', async () => {

    (logger.warn as jest.Mock).mockClear();
    mockService.login.mockRejectedValue(new Error('Invalid credentials'));
    const req: any = { body: { email: 'a@b.com', password: '123456' }, ip: '127.0.0.1' };
    const res = mockResponse();

    await controller.login(req, res);

    const warnCall = (logger.warn as jest.Mock).mock.calls[0][0];

    expect(warnCall).not.toHaveProperty('email');
    expect(warnCall).toHaveProperty('emailHash');
    expect(typeof warnCall.emailHash).toBe('string');
    expect(warnCall.emailHash.length).toBe(16);
  });
});
