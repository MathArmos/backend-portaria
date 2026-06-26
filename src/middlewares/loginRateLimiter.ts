import rateLimit from 'express-rate-limit';
import { PostgresRateLimitExpressStore } from '../lib/ratelimit/PostgresRateLimitExpressStore';
import { PrismaRateLimitStore } from '../lib/ratelimit/PrismaRateLimitStore';
import { prisma } from '../database/prisma';

const ipKeyedLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ message: 'Too many login attempts. Try again later.' });
  },
});

const emailKeyedLimiter = rateLimit({
  store: new PostgresRateLimitExpressStore(
    new PrismaRateLimitStore(prisma),
    () => process.env.TENANT_ID ?? 'tenant-root',
    'loginrl:',
  ),
  keyGenerator: (req) => {
    const email = req.body?.email ?? '';
    const tenantId = req.body?.tenantId ?? 'tenant-root';
    return `${email}:${tenantId}`;
  },
  skip: (req) => !req.body?.email,
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: false,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ message: 'Too many login attempts for this account. Try again later.' });
  },
});

export const loginRateLimiter = [ipKeyedLimiter, emailKeyedLimiter];
