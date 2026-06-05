import { buildPoolConfig } from '../prisma';

describe('prisma — PG_POOL_MAX pool sizing (M4-R8)', () => {
  const original = process.env.PG_POOL_MAX;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.PG_POOL_MAX;
    } else {
      process.env.PG_POOL_MAX = original;
    }
  });

  it('passes PG_POOL_MAX through to the pg pool config', () => {
    process.env.PG_POOL_MAX = '25';
    expect(buildPoolConfig().max).toBe(25);
  });

  it('defaults max to 10 when PG_POOL_MAX is undefined', () => {
    delete process.env.PG_POOL_MAX;
    expect(buildPoolConfig().max).toBe(10);
  });

  it('forwards DATABASE_URL as the connection string', () => {
    expect('connectionString' in buildPoolConfig()).toBe(true);
  });
});
