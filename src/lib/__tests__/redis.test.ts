// ioredis-mock avoids a real network connection when redis.ts instantiates the
// singleton at import time.
jest.mock('ioredis', () => require('ioredis-mock'));

import { buildRedisOptions } from '../redis';

describe('redis — REDIS_TLS in-transit toggle (M4-R7)', () => {
  const original = process.env.REDIS_TLS;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.REDIS_TLS;
    } else {
      process.env.REDIS_TLS = original;
    }
  });

  it('includes tls with rejectUnauthorized:false when REDIS_TLS=true', () => {
    process.env.REDIS_TLS = 'true';
    expect(buildRedisOptions().tls).toEqual({ rejectUnauthorized: false });
  });

  it('omits tls when REDIS_TLS=false', () => {
    process.env.REDIS_TLS = 'false';
    expect(buildRedisOptions().tls).toBeUndefined();
  });

  it('omits tls when REDIS_TLS is undefined (default off)', () => {
    delete process.env.REDIS_TLS;
    expect('tls' in buildRedisOptions()).toBe(false);
  });

  it('keeps maxRetriesPerRequest null (required by BullMQ)', () => {
    expect(buildRedisOptions().maxRetriesPerRequest).toBeNull();
  });
});
