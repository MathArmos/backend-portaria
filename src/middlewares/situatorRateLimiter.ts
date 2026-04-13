import rateLimit from 'express-rate-limit';

export const situatorRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
        res.status(429).json({ message: 'Too many requests. Try again later.' });
    },
});
