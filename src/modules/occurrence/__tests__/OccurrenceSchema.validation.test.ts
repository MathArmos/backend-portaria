import {
  createOccurrenceSchema,
  updateOccurrenceSchema,
  executeBlockSchema,
} from '../controllers/schemas/OccurrenceSchema';

const VALID_CONDO_ID = '550e8400-e29b-41d4-a716-446655440000';
const VALID_RESIDENT_ID = '550e8400-e29b-41d4-a716-446655440001';

describe('createOccurrenceSchema', () => {
  const validPayload = {
    type: 'SOLICITACAO_CONTROLE',
    createdBy: 'AGENT',
    condominiumId: VALID_CONDO_ID,
    residentId: VALID_RESIDENT_ID,
  };

  it('1. valid minimal payload resolves', async () => {
    await expect(
      createOccurrenceSchema.validate(validPayload, { abortEarly: false }),
    ).resolves.toBeDefined();
  });

  it('2. missing condominiumId → ValidationError', async () => {
    const { condominiumId: _, ...payload } = validPayload;

    await expect(
      createOccurrenceSchema.validate(payload, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('3. non-uuid condominiumId → ValidationError', async () => {
    await expect(
      createOccurrenceSchema.validate(
        { ...validPayload, condominiumId: 'abc' },
        { abortEarly: false },
      ),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('4. missing residentId → ValidationError', async () => {
    const { residentId: _, ...payload } = validPayload;

    await expect(
      createOccurrenceSchema.validate(payload, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('5. type outside enum → ValidationError', async () => {
    await expect(
      createOccurrenceSchema.validate({ ...validPayload, type: 'INVALIDO' }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('6. missing type → ValidationError', async () => {
    const { type: _, ...payload } = validPayload;

    await expect(
      createOccurrenceSchema.validate(payload, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('7. createdBy outside enum → ValidationError', async () => {
    await expect(
      createOccurrenceSchema.validate(
        { ...validPayload, createdBy: 'RESIDENT' },
        { abortEarly: false },
      ),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('8. missing createdBy → ValidationError', async () => {
    const { createdBy: _, ...payload } = validPayload;

    await expect(
      createOccurrenceSchema.validate(payload, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('9. reason with less than 5 chars → ValidationError', async () => {
    await expect(
      createOccurrenceSchema.validate({ ...validPayload, reason: 'ab' }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('10. reason with 5+ chars → resolves', async () => {
    await expect(
      createOccurrenceSchema.validate({ ...validPayload, reason: 'abcde' }, { abortEarly: false }),
    ).resolves.toBeDefined();
  });

  it('11. reason null → resolves (nullable)', async () => {
    await expect(
      createOccurrenceSchema.validate({ ...validPayload, reason: null }, { abortEarly: false }),
    ).resolves.toBeDefined();
  });

  it('12. metadata as object → resolves', async () => {
    await expect(
      createOccurrenceSchema.validate(
        { ...validPayload, metadata: { key: 'value' } },
        { abortEarly: false },
      ),
    ).resolves.toBeDefined();
  });

  it('13. extra field → ValidationError (noUnknown)', async () => {
    await expect(
      createOccurrenceSchema.validate(
        { ...validPayload, foo: 'bar' },
        { abortEarly: false, stripUnknown: false },
      ),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });
});

describe('updateOccurrenceSchema', () => {
  it('1. empty payload → resolves (all fields optional)', async () => {
    await expect(updateOccurrenceSchema.validate({}, { abortEarly: false })).resolves.toBeDefined();
  });

  it('2. status IN_PROGRESS → resolves', async () => {
    await expect(
      updateOccurrenceSchema.validate({ status: 'IN_PROGRESS' }, { abortEarly: false }),
    ).resolves.toBeDefined();
  });

  it('3. status INVALIDO → ValidationError', async () => {
    await expect(
      updateOccurrenceSchema.validate({ status: 'INVALIDO' }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('4. reason with 4 chars → ValidationError (min 5)', async () => {
    await expect(
      updateOccurrenceSchema.validate({ reason: 'abcd' }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('5. reason with 5 chars → resolves', async () => {
    await expect(
      updateOccurrenceSchema.validate({ reason: 'abcde' }, { abortEarly: false }),
    ).resolves.toBeDefined();
  });

  it('6. extra field → ValidationError (noUnknown)', async () => {
    await expect(
      updateOccurrenceSchema.validate({ foo: 'bar' }, { abortEarly: false, stripUnknown: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });
});

describe('executeBlockSchema', () => {
  it('1. valid situatorPersonId → resolves', async () => {
    await expect(
      executeBlockSchema.validate({ situatorPersonId: 42 }, { abortEarly: false }),
    ).resolves.toBeDefined();
  });

  it('2. missing situatorPersonId → ValidationError', async () => {
    await expect(executeBlockSchema.validate({}, { abortEarly: false })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('3. situatorPersonId as string → ValidationError', async () => {
    await expect(
      executeBlockSchema.validate({ situatorPersonId: 'abc' }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('4. situatorPersonId negative → ValidationError', async () => {
    await expect(
      executeBlockSchema.validate({ situatorPersonId: -1 }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('5. situatorPersonId zero → ValidationError', async () => {
    await expect(
      executeBlockSchema.validate({ situatorPersonId: 0 }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('6. situatorPersonId non-integer → ValidationError', async () => {
    await expect(
      executeBlockSchema.validate({ situatorPersonId: 1.5 }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });
});
