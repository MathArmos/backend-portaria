import MetaWebhookController from '../controllers/MetaWebhookController';
import MetaWebhookService from '../services/MetaWebhookService';

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// NOTE: ErrorHandler is intentionally NOT mocked here so we exercise the real
// 500 mapping when handleIncoming rejects (GR-2.1 durability path).

const mockResponse = () => {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.type = jest.fn().mockReturnValue(res);
  return res;
};

const validRequest = () => {
  const body = {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'entry-1',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: '5511999999999', phone_number_id: 'phone-123' },
            },
          },
        ],
      },
    ],
  };
  const rawBody = Buffer.from(JSON.stringify(body));
  return {
    headers: { 'x-hub-signature-256': 'sha256=validsig' },
    body,
    ip: '127.0.0.1',
    rawBody,
  } as any;
};

describe('MetaWebhookController — durable ingestion (GR-2)', () => {
  let controller: MetaWebhookController;
  let mockService: { validateSignature: jest.Mock; handleIncoming: jest.Mock };

  beforeEach(() => {
    mockService = {
      validateSignature: jest.fn().mockReturnValue(true),
      handleIncoming: jest.fn().mockResolvedValue(undefined),
    };
    controller = new MetaWebhookController(mockService as unknown as MetaWebhookService);
  });

  it('enqueue failure (handleIncoming throws) → 500, never 200', async () => {
    mockService.handleIncoming.mockRejectedValue(new Error('queue.add failed'));
    const req = validRequest();
    const res = mockResponse();

    await controller.receiveMessages(req, res);

    expect(mockService.handleIncoming).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.status).not.toHaveBeenCalledWith(200);
  });

  it('happy path → 200 { received: true } only after enqueue resolves', async () => {
    const order: string[] = [];
    mockService.handleIncoming.mockImplementation(async () => {
      order.push('enqueue');
    });
    const req = validRequest();
    const res = mockResponse();
    res.status.mockImplementation((code: number) => {
      if (code === 200) order.push('respond');
      return res;
    });

    await controller.receiveMessages(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ received: true });
    expect(order).toEqual(['enqueue', 'respond']);
  });
});
