import bcrypt from 'bcrypt';
import AuthService from '../services/AuthService';

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
  ErrorHandler: { handle: jest.fn() },
}));

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest
    .fn()
    .mockResolvedValue('$2b$12$dummydummydummydummydudummydummydummydummydummydummydu'),
}));

const bcryptCompare = bcrypt.compare as jest.Mock;

beforeAll(() => {
  process.env.JWT_SECRET = 'a'.repeat(32);
});

beforeEach(() => {
  jest.clearAllMocks();
});

function makeService() {
  const tenantRepo = { findByEmail: jest.fn() };
  const operatorRepo = { findByEmail: jest.fn() };
  const service = new AuthService(tenantRepo as any, operatorRepo as any);
  return { service, tenantRepo, operatorRepo };
}

describe('login', () => {
  it('tenant não encontrado → rejeita com Invalid credentials', async () => {
    const { service, tenantRepo } = makeService();
    tenantRepo.findByEmail.mockResolvedValue(null);
    await expect(service.login({ email: 'a@b.com', password: 'pass' })).rejects.toThrow(
      'Invalid credentials',
    );
  });

  it('GR-7.3 — tenant não encontrado ainda executa um compare bcrypt (timing equalizado)', async () => {
    const { service, tenantRepo } = makeService();
    tenantRepo.findByEmail.mockResolvedValue(null);
    await expect(service.login({ email: 'a@b.com', password: 'pass' })).rejects.toThrow(
      'Invalid credentials',
    );
    expect(bcryptCompare).toHaveBeenCalledTimes(1);
  });

  it('tenant inativo → rejeita com Invalid credentials', async () => {
    const { service, tenantRepo } = makeService();
    tenantRepo.findByEmail.mockResolvedValue({
      id: 'tid',
      slug: 'slug',
      active: false,
      passwordHash: 'hash',
    });
    await expect(service.login({ email: 'a@b.com', password: 'pass' })).rejects.toThrow(
      'Invalid credentials',
    );
  });

  it('senha errada → rejeita com Invalid credentials', async () => {
    const { service, tenantRepo } = makeService();
    tenantRepo.findByEmail.mockResolvedValue({
      id: 'tid',
      slug: 'slug',
      active: true,
      passwordHash: 'hash',
    });
    bcryptCompare.mockResolvedValue(false);
    await expect(service.login({ email: 'a@b.com', password: 'wrong' })).rejects.toThrow(
      'Invalid credentials',
    );
  });

  it('credenciais válidas → resolve com { token: string }', async () => {
    const { service, tenantRepo } = makeService();
    tenantRepo.findByEmail.mockResolvedValue({
      id: 'tid',
      slug: 'slug',
      active: true,
      passwordHash: 'hash',
    });
    bcryptCompare.mockResolvedValue(true);
    await expect(service.login({ email: 'a@b.com', password: 'correct' })).resolves.toMatchObject({
      token: expect.any(String),
    });
  });
});

describe('loginOperator', () => {
  it('operator não encontrado → rejeita com Invalid credentials', async () => {
    const { service, operatorRepo } = makeService();
    operatorRepo.findByEmail.mockResolvedValue(null);
    await expect(
      service.loginOperator({ tenantId: 'tid', email: 'op@b.com', password: 'pass' }),
    ).rejects.toThrow('Invalid credentials');
  });

  it('GR-7.3 — operator não encontrado ainda executa um compare bcrypt (timing equalizado)', async () => {
    const { service, operatorRepo } = makeService();
    operatorRepo.findByEmail.mockResolvedValue(null);
    await expect(
      service.loginOperator({ tenantId: 'tid', email: 'op@b.com', password: 'pass' }),
    ).rejects.toThrow('Invalid credentials');
    expect(bcryptCompare).toHaveBeenCalledTimes(1);
  });

  it('operator inativo → rejeita com Invalid credentials', async () => {
    const { service, operatorRepo } = makeService();
    operatorRepo.findByEmail.mockResolvedValue({
      id: 'op1',
      tenantId: 'tid',
      role: 'ADMIN',
      active: false,
      passwordHash: 'hash',
    });
    await expect(
      service.loginOperator({ tenantId: 'tid', email: 'op@b.com', password: 'pass' }),
    ).rejects.toThrow('Invalid credentials');
  });

  it('senha errada → rejeita com Invalid credentials', async () => {
    const { service, operatorRepo } = makeService();
    operatorRepo.findByEmail.mockResolvedValue({
      id: 'op1',
      tenantId: 'tid',
      role: 'ADMIN',
      active: true,
      passwordHash: 'hash',
    });
    bcryptCompare.mockResolvedValue(false);
    await expect(
      service.loginOperator({ tenantId: 'tid', email: 'op@b.com', password: 'wrong' }),
    ).rejects.toThrow('Invalid credentials');
  });

  it('credenciais válidas → resolve com { token: string }', async () => {
    const { service, operatorRepo } = makeService();
    operatorRepo.findByEmail.mockResolvedValue({
      id: 'op1',
      tenantId: 'tid',
      role: 'ADMIN',
      active: true,
      passwordHash: 'hash',
    });
    bcryptCompare.mockResolvedValue(true);
    await expect(
      service.loginOperator({ tenantId: 'tid', email: 'op@b.com', password: 'correct' }),
    ).resolves.toMatchObject({ token: expect.any(String) });
  });
});
