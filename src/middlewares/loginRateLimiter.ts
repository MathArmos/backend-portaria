import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { redisClient } from '../lib/redis';
import logger from '../lib/logger';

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
    store: new RedisStore({
        prefix: 'loginrl:',
        sendCommand: async (...args: string[]) => {
            try {
                return await (redisClient as any).call(...args);
            } catch (_err) {
                logger.warn({ event: 'rate_limit_store_unavailable', store: 'redis' });
                return 0;
            }
        },
    }),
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
