import { Router, Request, Response } from 'express';
import { checkReadiness } from '../lib/health/healthCheck';

const router = Router();

router.get('/healthz', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

router.get('/readyz', async (_req: Request, res: Response) => {
  const result = await checkReadiness();
  const status = result.ready ? 200 : 503;
  res.status(status).json(result);
});

export default router;
