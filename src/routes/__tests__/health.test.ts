import express from 'express';
import request from 'supertest';
import healthRouter from '../health';

jest.mock('../../lib/health/healthCheck');
import { checkReadiness } from '../../lib/health/healthCheck';

const mockCheckReadiness = checkReadiness as jest.MockedFunction<typeof checkReadiness>;

const app = express();
app.use(express.json());
app.use(healthRouter);

describe('Health router', () => {
  describe('GET /healthz', () => {
    it('[HC-R-01] returns 200 without calling I/O', async () => {
      const res = await request(app).get('/healthz');
      expect(res.status).toBe(200);
      expect(mockCheckReadiness).not.toHaveBeenCalled();
    });
  });

  describe('GET /readyz', () => {
    it('[HC-R-02] returns 200 with checks when all dependencies are up', async () => {
      mockCheckReadiness.mockResolvedValueOnce({
        ready: true,
        checks: { postgres: true, redis: true },
      });

      const res = await request(app).get('/readyz');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        ready: true,
        checks: { postgres: true, redis: true },
      });
    });

    it('[HC-R-03] returns 503 when readiness fails', async () => {
      mockCheckReadiness.mockResolvedValueOnce({
        ready: false,
        checks: { postgres: true, redis: false },
      });

      const res = await request(app).get('/readyz');

      expect(res.status).toBe(503);
      expect(res.body).toEqual({
        ready: false,
        checks: { postgres: true, redis: false },
      });
    });
  });
});
