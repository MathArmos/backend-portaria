import { Queue } from 'bullmq';
import SituatorWebhookController from '../controllers/SituatorWebhookController';
import { BullMqPublisher } from '../../../lib/transport/BullMqPublisher';

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock('../../../lib/errors/ErrorHandler', () => {
  const { ValidationError } = require('yup');
  const { AppError } = require('../../../lib/errors/AppError');
  return {
    ErrorHandler: {
      handle: jest.fn((err: any, res: any) => {
        if (err instanceof ValidationError) return res.status(400).json({ error: err.message });
        if (err instanceof AppError) return res.status(err.statusCode).json({ error: err.message });
        res.status(500).json({ error: 'Internal server error' });
      }),
    },
  };
});

const mockResponse = () => {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.type = jest.fn().mockReturnValue(res);
  return res;
};

describe('SituatorWebhookController — Security', () => {
  let controller: SituatorWebhookController;
  let mockQueue: jest.Mocked<Pick<Queue, 'add'>>;

  beforeAll(() => {
    process.env.SITUATOR_WEBHOOK_TOKEN = 'valid-token-32-chars-exactly!!';
  });

  beforeEach(() => {
    mockQueue = { add: jest.fn().mockResolvedValue(undefined) };
    // T14: controller publishes via IJobPublisher; the bullmq adapter forwards to
    // `mockQueue.add('process-events', ...)`, so token/validation paths are unchanged.
    controller = new SituatorWebhookController(
      new BullMqPublisher(mockQueue as unknown as Queue, mockQueue as unknown as Queue),
    );
  });

  it('POST sem campo token no body → 400', async () => {
    const req: any = { body: { name: 'test', events: [] } };
    const res = mockResponse();

    await controller.receiveEvents(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('POST com token inválido → 401 Invalid webhook token', async () => {
    const req: any = {
      body: { name: 'test', token: 'wrong-token', events: [] },
    };
    const res = mockResponse();

    await controller.receiveEvents(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Invalid webhook token' });
  });

  it('POST com token válido e payload válido → 200 received: true', async () => {
    const req: any = {
      body: {
        name: 'test',
        token: 'valid-token-32-chars-exactly!!',
        events: [{ type: 'access', accountId: 1 }],
      },
    };
    const res = mockResponse();

    await controller.receiveEvents(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ received: true });
  });

  it('POST com mais de 500 eventos → 400', async () => {
    const req: any = {
      body: {
        name: 'test',
        token: 'valid-token-32-chars-exactly!!',
        events: Array(501).fill({ type: 'access', accountId: 1 }),
      },
    };
    const res = mockResponse();

    await controller.receiveEvents(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('POST com type desconhecido no evento → 400', async () => {
    const req: any = {
      body: {
        name: 'test',
        token: 'valid-token-32-chars-exactly!!',
        events: [{ type: 'unknown_type', accountId: 1 }],
      },
    };
    const res = mockResponse();

    await controller.receiveEvents(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('POST com campo desconhecido no evento → 400', async () => {
    // TODO: rate limit (429) requer integration test com Express server
    const req: any = {
      body: {
        name: 'test',
        token: 'valid-token-32-chars-exactly!!',
        events: [{ type: 'access', accountId: 1, injectedField: 'x' }],
      },
    };
    const res = mockResponse();

    await controller.receiveEvents(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });
});
