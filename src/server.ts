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
