import "dotenv/config";
import express, { Request, Response } from "express";
import "./lib/config"; // Validate required env vars at startup
import routes from "./routes";
import "./lib/queues/SituatorEventsWorker"; // Start Situator events worker
import "./lib/queues/WhatsAppWorker";      // Start WhatsApp messages worker
import "./lib/queues/ReviewWorker";        // Start Review dispatch worker

const app = express();

app.use(express.json({
  verify: (req: Request, _res: Response, buf: Buffer) => {
    (req as any).rawBody = buf;
  },
}));
app.use(routes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
