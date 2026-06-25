import MetaWebhookService from '../services/MetaWebhookService';
import { BullMqPublisher } from '../../../lib/transport/BullMqPublisher';

jest.mock('../../../lib/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
  handle: jest.fn(),
}));

describe('MetaWebhookService', () => {
  beforeAll(() => {
    process.env.META_APP_SECRET = 'test-secret';
    process.env.RATE_LIMIT_MAX_MESSAGES = '9999';
    process.env.RATE_LIMIT_WINDOW_SECONDS = '60';
  });

  const makeService = () => {
    const markerStore = {
      setIfAbsent: jest.fn().mockResolvedValue(true), // true = new (not duplicate)
      incrWithTtl: jest.fn().mockResolvedValue(1),
      exists: jest.fn().mockResolvedValue(false),
      delete: jest.fn().mockResolvedValue(undefined),
    };

    // T20: rate limiting moved to IRateLimitStore. Default isAllowed → true
    // (under limit) so these dedup/enqueue tests are unaffected by rate limiting.
    const rateLimitStore = {
      isAllowed: jest.fn().mockResolvedValue(true),
      increment: jest.fn().mockResolvedValue(1),
    };

    const metaSenderService = {
      sendText: jest.fn().mockResolvedValue(undefined),
    };

    const whatsAppQueue = {
      add: jest.fn().mockResolvedValue(undefined),
    };

    // T14: producers depend on IJobPublisher. Wrap the queue stub in the real
    // BullMqPublisher so the `whatsAppQueue.add` spy still receives the identical
    // (`msg:<wamid>`, job) call — the bullmq path is byte-for-byte equivalent.
    const service = new MetaWebhookService(
      markerStore as any,
      rateLimitStore as any,
      metaSenderService as any,
      new BullMqPublisher(whatsAppQueue as any, whatsAppQueue as any),
    );

    return { service, markerStore, rateLimitStore, metaSenderService, whatsAppQueue };
  };

  const makePayload = (overrides?: any) => {
    const basePayload = {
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
                messages: [
                  {
                    id: 'wamid-1',
                    from: '5511888888888',
                    type: 'text',
                    timestamp: '1700000000',
                    text: { body: 'Olá' },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    if (!overrides) {
      return basePayload;
    }

    return { ...basePayload, ...overrides };
  };

  describe('handleIncoming — field filter', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should call whatsAppQueue.add 1x when change.field === messages', async () => {
      const { service, whatsAppQueue } = makeService();

      const payload = makePayload();

      await service.handleIncoming(payload);

      expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);
    });

    it('should NOT call whatsAppQueue.add when change.field === status_update', async () => {
      const { service, whatsAppQueue } = makeService();

      const payload = makePayload({
        entry: [
          {
            id: 'entry-1',
            changes: [
              {
                field: 'status_update',
                value: { status: 'delivered' },
              },
            ],
          },
        ],
      });

      await service.handleIncoming(payload);

      expect(whatsAppQueue.add).not.toHaveBeenCalled();
    });

    it('should call whatsAppQueue.add exactly 1x for payload with 2 changes where one is messages and the other is different', async () => {
      const { service, whatsAppQueue } = makeService();

      const payload = makePayload({
        entry: [
          {
            id: 'entry-1',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: { display_phone_number: '5511999999999', phone_number_id: 'phone-123' },
                  messages: [
                    {
                      id: 'wamid-1',
                      from: '5511888888888',
                      type: 'text',
                      timestamp: '1700000000',
                      text: { body: 'Olá' },
                    },
                  ],
                },
              },
              {
                field: 'other',
                value: { something: true },
              },
            ],
          },
        ],
      });

      await service.handleIncoming(payload);

      expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleIncoming — dedup', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should call whatsAppQueue.add 1x when markerStore.setIfAbsent returns true (new)', async () => {
      const { service, markerStore, whatsAppQueue } = makeService();

      markerStore.setIfAbsent.mockResolvedValue(true);

      const payload = makePayload();

      await service.handleIncoming(payload);

      expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);
    });

    it('should NOT call whatsAppQueue.add when markerStore.setIfAbsent returns false (duplicate)', async () => {
      const { service, markerStore, whatsAppQueue } = makeService();

      markerStore.setIfAbsent.mockResolvedValue(false);

      const payload = makePayload();

      await service.handleIncoming(payload);

      expect(whatsAppQueue.add).not.toHaveBeenCalled();
    });

    it('should call whatsAppQueue.add exactly 1x for payload with 2 messages when setIfAbsent returns true then false', async () => {
      const { service, markerStore, whatsAppQueue } = makeService();

      markerStore.setIfAbsent.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

      const payload = makePayload({
        entry: [
          {
            id: 'entry-1',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: { display_phone_number: '5511999999999', phone_number_id: 'phone-123' },
                  messages: [
                    {
                      id: 'wamid-1',
                      from: '5511888888888',
                      type: 'text',
                      timestamp: '1700000000',
                      text: { body: 'Olá' },
                    },
                    {
                      id: 'wamid-2',
                      from: '5511888888888',
                      type: 'text',
                      timestamp: '1700000000',
                      text: { body: 'Olá 2' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      await service.handleIncoming(payload);

      expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleIncoming — text extraction', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should set jobData.text to message body when type is text', async () => {
      const { service, whatsAppQueue } = makeService();

      const payload = makePayload();

      await service.handleIncoming(payload);

      const [, jobData] = whatsAppQueue.add.mock.calls[0];

      expect(jobData.text).toBe('Olá');
    });

    it('should set jobData.text to undefined when type is image', async () => {
      const { service, whatsAppQueue } = makeService();

      const payload = makePayload({
        entry: [
          {
            id: 'entry-1',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: { display_phone_number: '5511999999999', phone_number_id: 'phone-123' },
                  messages: [
                    {
                      id: 'wamid-1',
                      from: '5511888888888',
                      type: 'image',
                      timestamp: '1700000000',
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      await service.handleIncoming(payload);

      const [, jobData] = whatsAppQueue.add.mock.calls[0];

      expect(jobData.text).toBeUndefined();
    });

    it('should set jobData.text to undefined when type is text but text field is absent', async () => {
      const { service, whatsAppQueue } = makeService();

      const payload = makePayload({
        entry: [
          {
            id: 'entry-1',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: { display_phone_number: '5511999999999', phone_number_id: 'phone-123' },
                  messages: [
                    { id: 'wamid-1', from: '5511888888888', type: 'text', timestamp: '1700000000' },
                  ],
                },
              },
            ],
          },
        ],
      });

      await service.handleIncoming(payload);

      const [, jobData] = whatsAppQueue.add.mock.calls[0];

      expect(jobData.text).toBeUndefined();
    });
  });

  describe('handleIncoming — contactName', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should set jobData.contactName when contact wa_id matches message.from', async () => {
      const { service, whatsAppQueue } = makeService();

      const payload = makePayload({
        entry: [
          {
            id: 'entry-1',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: { display_phone_number: '5511999999999', phone_number_id: 'phone-123' },
                  messages: [
                    {
                      id: 'wamid-1',
                      from: '5511888888888',
                      type: 'text',
                      timestamp: '1700000000',
                      text: { body: 'Olá' },
                    },
                  ],
                  contacts: [{ wa_id: '5511888888888', profile: { name: 'João Silva' } }],
                },
              },
            ],
          },
        ],
      });

      await service.handleIncoming(payload);

      const [, jobData] = whatsAppQueue.add.mock.calls[0];

      expect(jobData.contactName).toBe('João Silva');
    });

    it('should set jobData.contactName to undefined when contact wa_id does not match message.from', async () => {
      const { service, whatsAppQueue } = makeService();

      const payload = makePayload({
        entry: [
          {
            id: 'entry-1',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: { display_phone_number: '5511999999999', phone_number_id: 'phone-123' },
                  messages: [
                    {
                      id: 'wamid-1',
                      from: '5511888888888',
                      type: 'text',
                      timestamp: '1700000000',
                      text: { body: 'Olá' },
                    },
                  ],
                  contacts: [{ wa_id: '5599999999999', profile: { name: 'Outro' } }],
                },
              },
            ],
          },
        ],
      });

      await service.handleIncoming(payload);

      const [, jobData] = whatsAppQueue.add.mock.calls[0];

      expect(jobData.contactName).toBeUndefined();
    });

    it('should set jobData.contactName to undefined when contacts field is absent', async () => {
      const { service, whatsAppQueue } = makeService();

      const payload = makePayload();

      await service.handleIncoming(payload);

      const [, jobData] = whatsAppQueue.add.mock.calls[0];

      expect(jobData.contactName).toBeUndefined();
    });

    it('should truncate jobData.contactName to 255 characters when profile.name has 300 characters', async () => {
      const { service, whatsAppQueue } = makeService();

      const payload = makePayload({
        entry: [
          {
            id: 'entry-1',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: { display_phone_number: '5511999999999', phone_number_id: 'phone-123' },
                  messages: [
                    {
                      id: 'wamid-1',
                      from: '5511888888888',
                      type: 'text',
                      timestamp: '1700000000',
                      text: { body: 'Olá' },
                    },
                  ],
                  contacts: [{ wa_id: '5511888888888', profile: { name: 'A'.repeat(300) } }],
                },
              },
            ],
          },
        ],
      });

      await service.handleIncoming(payload);

      const [, jobData] = whatsAppQueue.add.mock.calls[0];

      expect(jobData.contactName).toHaveLength(255);
    });
  });
});
