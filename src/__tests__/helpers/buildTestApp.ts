import express, { Express, Request, Response } from 'express';
import MetaWebhookController from '../../modules/whatsapp/controllers/MetaWebhookController';

export function buildTestApp(deps: { controller: MetaWebhookController }): Express {
  const app = express();

  app.use(
    express.json({
      verify: (req: Request, _res: Response, buf: Buffer) => {
        (req as any).rawBody = buf;
      },
    }),
  );

  app.post('/webhook', deps.controller.receiveMessages);
  app.get('/webhook', deps.controller.verify);

  return app;
}
