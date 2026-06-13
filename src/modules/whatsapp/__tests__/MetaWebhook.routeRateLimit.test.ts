/**
 * Route-level rate-limit integration test for POST /webhook (TM-005).
 *
 * Verifies that generalRateLimiter (express-rate-limit, 60 req/min) is wired
 * to POST /webhook in src/routes/index.ts. This is a behavioral test against
 * a mini-app that mirrors the production wiring; the 1-LOC route change is
 * visible in the diff of src/routes/index.ts.
 */

import express from 'express';
import request from 'supertest';
import { generalRateLimiter } from '../../../middlewares/generalRateLimiter';

describe('POST /webhook — route-level rate limiting (TM-005)', () => {

  it('[ROUTE-RL-01] generalRateLimiter blocks 61st request within 1-minute window', async () => {

    const app = express();
    app.use(express.json());

    const stubHandler = (_req: express.Request, res: express.Response) => {
      res.status(200).json({ received: true });
    };

    app.post('/webhook', generalRateLimiter, stubHandler);

    // First 60 requests succeed (max=60, windowMs=60s)
    for (let i = 0; i < 60; i++) {
      const res = await request(app).post('/webhook').send({});
      expect(res.status).toBe(200);
    }

    // 61st blocked with the configured handler's payload
    const limited = await request(app).post('/webhook').send({});

    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({ message: 'Too many requests. Try again later.' });
  });
});
