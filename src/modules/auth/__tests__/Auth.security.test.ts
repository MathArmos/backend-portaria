import AuthController from '../controllers/AuthController';
import AuthService from '../services/AuthService';
import { authenticate } from '../../../middlewares/authenticate';
import logger from '../../../lib/logger';
import express from 'express';
import request from 'supertest';
import rateLimit from 'express-rate-limit';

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
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.type = jest.fn().mockReturnValue(res);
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
    const req: any = {
      body: { email: 'a@b.com', password: 'Senha123!', rememberMe: true },
      ip: '127.0.0.1',
    };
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
    const req: any = {
      body: {
        tenantId: '550e8400-e29b-41d4-a716-446655440000',
        email: 'op@b.com',
        password: 'Senha123!',
      },
      ip: '10.0.0.1',
    };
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

// ---------------------------------------------------------------------------
// TM-OP-05 — Email-keyed brute force protection (loginRateLimiter)
// ---------------------------------------------------------------------------
// ioredis-mock v8 does not implement `call()`, so the production emailKeyedLimiter
// (which wraps redisClient.call in sendCommand) always fail-opens in the test
// environment. Cases below mirror the emailKeyedLimiter config using MemoryStore
// to validate behavior (max=5, email:tenantId key, correct 429 message) without
// requiring a live Redis. The T14 smoke validates the actual Redis-backed limiter.
// ---------------------------------------------------------------------------

describe('loginRateLimiter — email-keyed brute force protection (TM-OP-05)', () => {
  const buildEmailKeyedTestLimiter = () =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 5,
      standardHeaders: false,
      legacyHeaders: false,
      keyGenerator: (req) => {
        const body = (req as any).body ?? {};
        const email = body.email ?? '';
        const tenantId = body.tenantId ?? 'tenant-root';
        return `${email}:${tenantId}`;
      },
      skip: (req) => !(req as any).body?.email,
      handler: (_req, res) => {
        res
          .status(429)
          .json({ message: 'Too many login attempts for this account. Try again later.' });
      },
    });

  it('Case 1: 6 attempts same email+tenantId with different IPs → 6th returns 429 email-keyed message', async () => {
    const app = express();
    app.use(express.json());
    app.post('/auth/operator/login', buildEmailKeyedTestLimiter(), (_req, res) => {
      res.json({ ok: true });
    });

    const payload = { email: 'brute@test.com', tenantId: '550e8400-e29b-41d4-a716-446655440000' };

    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post('/auth/operator/login')
        .set('X-Forwarded-For', `10.0.0.${i}`)
        .send(payload);
      expect(res.status).toBe(200);
    }

    const res6 = await request(app)
      .post('/auth/operator/login')
      .set('X-Forwarded-For', '10.99.0.1')
      .send(payload);

    expect(res6.status).toBe(429);
    expect(res6.body.message).toBe('Too many login attempts for this account. Try again later.');
  });

  it.skip('Case 2: Redis restart simulation — counter persistence (requires live Redis)', () => {
    // ioredis-mock v8 lacks `call()`, the method used in loginRateLimiter sendCommand.
    // The emailKeyedLimiter fail-opens in tests (sendCommand catch returns 0, no blocking).
    // Validate manually during T14 smoke: stop Redis mid-session; observe that the limiter
    // logs rate_limit_store_unavailable and continues to allow login (fail-open, AD-01).
    // On Redis restart, the counter resets — this is expected and acceptable per AD-01.
  });
});
