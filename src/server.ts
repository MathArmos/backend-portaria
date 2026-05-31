import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import helmet from "helmet";
import cors from "cors";
import { config } from "./lib/config"; // Validate required env vars at startup
import logger from "./lib/logger";
import routes from "./routes";
import "./lib/queues/SituatorEventsWorker"; // Start Situator events worker
import "./lib/queues/WhatsAppWorker";      // Start WhatsApp messages worker
import "./lib/queues/ReviewWorker";        // Start Review dispatch worker
import "./lib/queues/MessageRetentionWorker"; // Start LGPD message retention purge worker
import { ErrorHandler } from "./lib/errors/ErrorHandler";

const app = express();

const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS?.split(',').map(o => o.trim()) ?? [];

app.use(helmet());
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({
  verify: (req: Request, _res: Response, buf: Buffer) => {
    (req as any).rawBody = buf;
  },
}));
app.use(routes);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  ErrorHandler.handle(err, res);
});

const PORT = process.env.PORT || 3000;

logger.info(
    { lgpdRetentionDays: config.lgpdRetentionDaysMessages },
    "[Startup] LGPD message retention window (days)",
);

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
