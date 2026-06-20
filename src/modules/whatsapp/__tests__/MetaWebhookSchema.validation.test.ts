import { metaWebhookSchema } from '../controllers/schemas/MetaWebhookSchema';

jest.mock('../../../lib/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
  handle: jest.fn(),
}));

const VALID_MINIMAL = {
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

describe('metaWebhookSchema', () => {
  it('1. VALID_MINIMAL resolves without error', async () => {
    await expect(
      metaWebhookSchema.validate(VALID_MINIMAL, { abortEarly: false }),
    ).resolves.toBeDefined();
  });

  it('2. missing object → ValidationError', async () => {
    const { object: _, ...payload } = VALID_MINIMAL;

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('3. missing entry → ValidationError', async () => {
    const { entry: _, ...payload } = VALID_MINIMAL;

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('4. missing entry[0].id → ValidationError', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [{ ...VALID_MINIMAL.entry[0], id: undefined }],
    };

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('5. missing entry[0].changes → ValidationError', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [{ id: 'entry-1', changes: undefined }],
    };

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('6. missing changes[0].field → ValidationError', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [
        {
          ...VALID_MINIMAL.entry[0],
          changes: [{ ...VALID_MINIMAL.entry[0].changes[0], field: undefined }],
        },
      ],
    };

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('7. missing changes[0].value.messaging_product → ValidationError', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [
        {
          ...VALID_MINIMAL.entry[0],
          changes: [
            {
              ...VALID_MINIMAL.entry[0].changes[0],
              value: { ...VALID_MINIMAL.entry[0].changes[0].value, messaging_product: undefined },
            },
          ],
        },
      ],
    };

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('8. missing changes[0].value.metadata.display_phone_number → ValidationError', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [
        {
          ...VALID_MINIMAL.entry[0],
          changes: [
            {
              ...VALID_MINIMAL.entry[0].changes[0],
              value: {
                ...VALID_MINIMAL.entry[0].changes[0].value,
                metadata: { phone_number_id: 'phone-123' },
              },
            },
          ],
        },
      ],
    };

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('9. missing changes[0].value.metadata.phone_number_id → ValidationError', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [
        {
          ...VALID_MINIMAL.entry[0],
          changes: [
            {
              ...VALID_MINIMAL.entry[0].changes[0],
              value: {
                ...VALID_MINIMAL.entry[0].changes[0].value,
                metadata: { display_phone_number: '5511999999999' },
              },
            },
          ],
        },
      ],
    };

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('10. messages[0].id absent → ValidationError', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [
        {
          ...VALID_MINIMAL.entry[0],
          changes: [
            {
              ...VALID_MINIMAL.entry[0].changes[0],
              value: {
                ...VALID_MINIMAL.entry[0].changes[0].value,
                messages: [{ from: '5511888888888', type: 'text', timestamp: '1700000000' }],
              },
            },
          ],
        },
      ],
    };

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('11. messages[0].from absent → ValidationError', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [
        {
          ...VALID_MINIMAL.entry[0],
          changes: [
            {
              ...VALID_MINIMAL.entry[0].changes[0],
              value: {
                ...VALID_MINIMAL.entry[0].changes[0].value,
                messages: [{ id: 'wamid-1', type: 'text', timestamp: '1700000000' }],
              },
            },
          ],
        },
      ],
    };

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('12. messages[0].type absent → ValidationError', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [
        {
          ...VALID_MINIMAL.entry[0],
          changes: [
            {
              ...VALID_MINIMAL.entry[0].changes[0],
              value: {
                ...VALID_MINIMAL.entry[0].changes[0].value,
                messages: [{ id: 'wamid-1', from: '5511888888888', timestamp: '1700000000' }],
              },
            },
          ],
        },
      ],
    };

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('13. messages[0].timestamp absent → ValidationError', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [
        {
          ...VALID_MINIMAL.entry[0],
          changes: [
            {
              ...VALID_MINIMAL.entry[0].changes[0],
              value: {
                ...VALID_MINIMAL.entry[0].changes[0].value,
                messages: [{ id: 'wamid-1', from: '5511888888888', type: 'text' }],
              },
            },
          ],
        },
      ],
    };

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('14. valid payload with messages fully populated → resolves', async () => {
    const payload = {
      ...VALID_MINIMAL,
      entry: [
        {
          ...VALID_MINIMAL.entry[0],
          changes: [
            {
              ...VALID_MINIMAL.entry[0].changes[0],
              value: {
                ...VALID_MINIMAL.entry[0].changes[0].value,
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

    await expect(metaWebhookSchema.validate(payload, { abortEarly: false })).resolves.toBeDefined();
  });

  it('15. VALID_MINIMAL without messages field → resolves (messages is optional)', async () => {
    await expect(
      metaWebhookSchema.validate(VALID_MINIMAL, { abortEarly: false }),
    ).resolves.toBeDefined();
  });
});
