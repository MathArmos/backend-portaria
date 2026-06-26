import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './lib/config';
import logger from './lib/logger';
import routes from './routes';
import healthRouter from './routes/health';
import { registerGracefulShutdown } from './lib/shutdown';
import { registerProcessGuards } from './lib/processGuards';
import { ErrorHandler } from './lib/errors/ErrorHandler';

registerProcessGuards();

const app = express();

// Cloud Run terminates TLS at a single Google front-end proxy that injects
// X-Forwarded-For. express-rate-limit v8 throws (ERR_ERL_UNEXPECTED_X_FORWARDED_FOR)
// unless Express is told to trust exactly that one hop, so the rate limiter can
// derive the real client IP instead of crashing the request. One hop only (not
// `true`) so clients can't spoof X-Forwarded-For to evade per-IP limits.
app.set('trust proxy', 1);

const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS?.split(',').map((o) => o.trim()) ?? [];

app.use(helmet());
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(
  express.json({
    verify: (req: Request, _res: Response, buf: Buffer) => {
      (req as any).rawBody = buf;
    },
  }),
);
app.use(healthRouter);
app.use(routes);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  ErrorHandler.handle(err, res);
});

const PORT = process.env.PORT || 3000;

logger.info(
  { lgpdRetentionDays: config.lgpdRetentionDaysMessages },
  '[Startup] LGPD message retention window (days)',
);

const httpServer = app.listen(PORT, () => {
  logger.info({ port: PORT }, 'API server listening');
});

registerGracefulShutdown({ httpServer, closables: [] });
