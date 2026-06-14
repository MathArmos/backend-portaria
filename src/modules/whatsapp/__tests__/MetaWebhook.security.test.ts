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

jest.mock('../../../lib/errors/ErrorHandler', () => ({
  ErrorHandler: {
    handle: jest.fn(),
  },
}));

const mockResponse = () => {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.type = jest.fn().mockReturnValue(res);
  return res;
};

describe('MetaWebhookController — Security', () => {

  let controller: MetaWebhookController;
  let mockService: { validateSignature: jest.Mock; handleIncoming: jest.Mock };

  beforeAll(() => {

    process.env.META_WEBHOOK_VERIFY_TOKEN = 'valid-token';
  });

  beforeEach(() => {

    mockService = {
      validateSignature: jest.fn(),
      handleIncoming: jest.fn().mockResolvedValue(undefined),
    };

    controller = new MetaWebhookController(mockService as unknown as MetaWebhookService);
  });

  it('POST sem x-hub-signature-256 → 401 Missing signature', async () => {

    const body = { object: 'test' };
    const rawBody = Buffer.from(JSON.stringify(body));
    const req: any = { headers: {}, body, ip: '127.0.0.1', rawBody };
    const res = mockResponse();

    await controller.receiveMessages(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Missing signature' });
  });

  it('POST com assinatura inválida → 401 Invalid signature', async () => {

    const body = { object: 'test' };
    const rawBody = Buffer.from(JSON.stringify(body));
    mockService.validateSignature.mockReturnValue(false);
    const req: any = {
      headers: { 'x-hub-signature-256': 'sha256=invalidsig' },
      body,
      ip: '127.0.0.1',
      rawBody,
    };
    const res = mockResponse();

    await controller.receiveMessages(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Invalid signature' });
  });

  it('POST com payload malformado (entry ausente) → 400 Invalid payload', async () => {

    const body = { object: 'whatsapp_business_account' };
    const rawBody = Buffer.from(JSON.stringify(body));
    mockService.validateSignature.mockReturnValue(true);
    const req: any = {
      headers: { 'x-hub-signature-256': 'sha256=validsig' },
      body,
      ip: '127.0.0.1',
      rawBody,
    };
    const res = mockResponse();

    await controller.receiveMessages(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Invalid payload' });
  });

  it('GET /webhook com verify_token incorreto → 403 Forbidden', () => {

    const req: any = {
      query: {
        'hub.mode': 'subscribe',
        'hub.verify_token': 'wrong-token',
        'hub.challenge': 'challenge123',
      },
    };
    const res = mockResponse();

    controller.verify(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: 'Forbidden' });
  });

  it('GR-7.2 — GET /webhook com token esperado vazio + verify_token vazio → 403 (não ecoa challenge)', () => {

    const original = process.env.META_WEBHOOK_VERIFY_TOKEN;
    process.env.META_WEBHOOK_VERIFY_TOKEN = '';

    try {
      const req: any = {
        query: {
          'hub.mode': 'subscribe',
          'hub.verify_token': '',
          'hub.challenge': 'challenge123',
        },
      };
      const res = mockResponse();

      controller.verify(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ error: 'Forbidden' });
      expect(res.send).not.toHaveBeenCalled();
    } finally {
      if (original === undefined) {
        delete process.env.META_WEBHOOK_VERIFY_TOKEN;
      } else {
        process.env.META_WEBHOOK_VERIFY_TOKEN = original;
      }
    }
  });

  it('POST com payload válido e assinatura válida → 200 received: true, handleIncoming chamado 1x', async () => {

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
                metadata: {
                  display_phone_number: '5511999999999',
                  phone_number_id: 'phone-123',
                },
              },
            },
          ],
        },
      ],
    };
    const rawBody = Buffer.from(JSON.stringify(body));
    mockService.validateSignature.mockReturnValue(true);
    const req: any = {
      headers: { 'x-hub-signature-256': 'sha256=validsig' },
      body,
      ip: '127.0.0.1',
      rawBody,
    };
    const res = mockResponse();

    await controller.receiveMessages(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ received: true });
    expect(mockService.handleIncoming).toHaveBeenCalledTimes(1);
  });
});
