import MetricsController from '../controllers/MetricsController';
import MetricsService from '../services/MetricsService';
import { authenticate } from '../../../middlewares/authenticate';
import { requireRole } from '../../../middlewares/requireRole';
import { generalRateLimiter } from '../../../middlewares/generalRateLimiter';
import { metricsQuerySchema } from '../controllers/schemas/MetricsSchema';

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

describe('MetricsController — Security', () => {

  let mockService: jest.Mocked<Pick<MetricsService, 'getSummary'>>;
  let controller: MetricsController;

  beforeEach(() => {

    mockService = { getSummary: jest.fn() };

    controller = new MetricsController(mockService as unknown as MetricsService);
  });

  // --- 401 via authenticate middleware ---

  it('401 — GET /metrics/summary sem Authorization header', () => {

    const req: any = { headers: {}, ip: '127.0.0.1' };
    const res = mockResponse();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  // --- 403 via requireRole middleware ---

  it('403 — role "admin" não autorizado → requireRole retorna 403', () => {

    const req: any = { role: 'admin' };
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['tenant', 'operator', 'quality'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden' });
    expect(next).not.toHaveBeenCalled();
  });

  it('403 — role ausente → requireRole retorna 403', () => {

    const req: any = {};
    const res = mockResponse();
    const next = jest.fn();

    requireRole(['tenant', 'operator', 'quality'])(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  // --- 400 via schema validation (controller path) ---

  it('400 — period ausente retorna 400', async () => {

    const req: any = { query: {}, tenantId: 'tenant-A' };
    const res = mockResponse();

    await controller.getSummary(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('400 — period inválido retorna 400', async () => {

    const req: any = { query: { period: 'month' }, tenantId: 'tenant-A' };
    const res = mockResponse();

    await controller.getSummary(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('400 — campo desconhecido no query → schema strict rejeita', async () => {

    await expect(
      metricsQuerySchema.validate({ period: 'day', unknown: 'evil' }, { abortEarly: false }),
    ).rejects.toThrow();
  });

  // --- no raw-500: unexpected error routes through ErrorHandler ---

  it('erro inesperado → ErrorHandler.handle chamado (sem raw-500)', async () => {

    const { ErrorHandler } = require('../../../lib/errors/ErrorHandler');

    mockService.getSummary.mockRejectedValue(new Error('DB connection lost'));

    const req: any = { query: { period: 'day' }, tenantId: 'tenant-A' };
    const res = mockResponse();

    await controller.getSummary(req, res);

    expect(ErrorHandler.handle).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalledWith(500);
  });

  // --- generalRateLimiter smoke test ---

  it('generalRateLimiter é uma função (middleware registrado nas rotas)', () => {

    expect(typeof generalRateLimiter).toBe('function');
  });
});
