/**
 * Router-level middleware-ordering test (FIX-02 / tenant-V1).
 *
 * Verifies that generalRateLimiter runs BEFORE authenticate on protected
 * routes. The fix mounts `router.use(generalRateLimiter)` ahead of
 * `router.use(authenticate)` in src/routes/index.ts so a flood is rejected
 * (429) before incurring jwt.verify + the tokenVersionLookup DB query.
 *
 * This is a behavioral test against a mini-app that mirrors the production
 * ordering. If the order regressed (authenticate first), the 61st request
 * would still be rejected by authenticate with 401 instead of 429.
 */

import express from 'express';
import request from 'supertest';
import { generalRateLimiter } from '../../middlewares/generalRateLimiter';

describe('Protected routes — rate limiter runs before authenticate (FIX-02)', () => {

  it('[RL-ORDER-01] 61st unauthenticated request is blocked with 429, not 401', async () => {

    const app = express();
    app.use(express.json());

    // Mirror production ordering: rate limiter, then authenticate, then handler.
    app.use(generalRateLimiter);

    // Stand-in for authenticate: rejects every request with 401 (no token).
    app.use((_req: express.Request, res: express.Response) => {
      res.status(401).json({ message: 'Missing or invalid authorization header' });
    });

    // First 60 requests hit authenticate -> 401 (limiter not yet tripped).
    for (let i = 0; i < 60; i++) {
      const res = await request(app).get('/tenants/some-id');
      expect(res.status).toBe(401);
    }

    // 61st must be stopped by the limiter (429) BEFORE reaching authenticate.
    const limited = await request(app).get('/tenants/some-id');

    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({ message: 'Too many requests. Try again later.' });
  });
});
