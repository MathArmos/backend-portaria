import { loginSchema, operatorLoginSchema } from '../controllers/schemas/AuthSchema';

const VALID_LOGIN = { email: 'a@b.com', password: '123456' };
const VALID_OPERATOR = {
  tenantId: '550e8400-e29b-41d4-a716-446655440000',
  email: 'op@b.com',
  password: '12345678',
};

describe('loginSchema', () => {
  it('payload válido mínimo → resolve', async () => {
    await expect(loginSchema.validate(VALID_LOGIN, { abortEarly: false })).resolves.toBeDefined();
  });

  it('email ausente → ValidationError', async () => {
    await expect(
      loginSchema.validate({ password: '123456' }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('email com formato inválido → ValidationError', async () => {
    await expect(
      loginSchema.validate({ email: 'not-an-email', password: '123456' }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('password ausente → ValidationError', async () => {
    await expect(
      loginSchema.validate({ email: 'a@b.com' }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('password com 5 chars → ValidationError (min 6)', async () => {
    await expect(
      loginSchema.validate({ email: 'a@b.com', password: '12345' }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('password com 6 chars → resolve (boundary ok)', async () => {
    await expect(
      loginSchema.validate({ email: 'a@b.com', password: '123456' }, { abortEarly: false }),
    ).resolves.toBeDefined();
  });

  it('password com 72 chars → resolve (boundary ok)', async () => {
    await expect(
      loginSchema.validate({ email: 'a@b.com', password: 'A'.repeat(72) }, { abortEarly: false }),
    ).resolves.toBeDefined();
  });

  it('password com 73 chars → ValidationError (max 72)', async () => {
    await expect(
      loginSchema.validate({ email: 'a@b.com', password: 'A'.repeat(73) }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('campo extra rememberMe → ValidationError (noUnknown)', async () => {
    await expect(
      loginSchema.validate(
        { ...VALID_LOGIN, rememberMe: true },
        { abortEarly: false, stripUnknown: false },
      ),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });
});

describe('operatorLoginSchema', () => {
  it('payload válido mínimo → resolve', async () => {
    await expect(
      operatorLoginSchema.validate(VALID_OPERATOR, { abortEarly: false }),
    ).resolves.toBeDefined();
  });

  it('tenantId ausente → ValidationError', async () => {
    await expect(
      operatorLoginSchema.validate(
        { email: 'op@b.com', password: '12345678' },
        { abortEarly: false },
      ),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('tenantId não-uuid → ValidationError', async () => {
    await expect(
      operatorLoginSchema.validate({ ...VALID_OPERATOR, tenantId: 'abc' }, { abortEarly: false }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('email inválido → ValidationError', async () => {
    await expect(
      operatorLoginSchema.validate(
        { ...VALID_OPERATOR, email: 'not-an-email' },
        { abortEarly: false },
      ),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('password com 7 chars → ValidationError (min 8)', async () => {
    await expect(
      operatorLoginSchema.validate(
        { ...VALID_OPERATOR, password: '1234567' },
        { abortEarly: false },
      ),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('password com 8 chars → resolve (boundary ok)', async () => {
    await expect(
      operatorLoginSchema.validate(
        { ...VALID_OPERATOR, password: '12345678' },
        { abortEarly: false },
      ),
    ).resolves.toBeDefined();
  });

  it('campo extra foo → ValidationError (noUnknown)', async () => {
    await expect(
      operatorLoginSchema.validate(
        { ...VALID_OPERATOR, foo: 'bar' },
        { abortEarly: false, stripUnknown: false },
      ),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });
});
