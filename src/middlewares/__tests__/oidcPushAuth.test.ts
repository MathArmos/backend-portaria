import { Request, Response } from 'express';

// GCR-13 — OIDC push auth. The middleware reads PUSH_OIDC_AUDIENCE /
// PUSH_OIDC_SERVICE_ACCOUNT from config (evaluated at import), so require it under
// jest.isolateModules after setting the env, and inject a fake OAuth2Client.

const AUDIENCE = 'https://guardian-worker.example.run.app';
const SERVICE_ACCOUNT = 'push@guardian-demo.iam.gserviceaccount.com';

type VerifyFn = jest.Mock;

const loadMiddleware = (verifyIdToken: VerifyFn) => {
  let createOidcPushAuth!: typeof import('../oidcPushAuth').createOidcPushAuth;

  jest.isolateModules(() => {
    createOidcPushAuth = (require('../oidcPushAuth') as typeof import('../oidcPushAuth'))
      .createOidcPushAuth;
  });

  const fakeClient = { verifyIdToken } as never;

  return createOidcPushAuth(fakeClient);
};

const buildRes = () => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);

  return res as Response;
};

describe('oidcPushAuth (GCR-13)', () => {
  const snapshot: Record<string, string | undefined> = {};

  beforeEach(() => {
    snapshot.PUSH_OIDC_AUDIENCE = process.env.PUSH_OIDC_AUDIENCE;
    snapshot.PUSH_OIDC_SERVICE_ACCOUNT = process.env.PUSH_OIDC_SERVICE_ACCOUNT;
    process.env.PUSH_OIDC_AUDIENCE = AUDIENCE;
    process.env.PUSH_OIDC_SERVICE_ACCOUNT = SERVICE_ACCOUNT;
  });

  afterEach(() => {
    for (const key of ['PUSH_OIDC_AUDIENCE', 'PUSH_OIDC_SERVICE_ACCOUNT']) {
      if (snapshot[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = snapshot[key];
      }
    }
  });

  it('calls next() for a valid token from the expected service account', async () => {
    const verifyIdToken = jest.fn().mockResolvedValue({
      getPayload: () => ({ email: SERVICE_ACCOUNT, email_verified: true }),
    });
    const middleware = loadMiddleware(verifyIdToken);
    const req = { headers: { authorization: 'Bearer good-token' } } as Request;
    const res = buildRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(verifyIdToken).toHaveBeenCalledWith({ idToken: 'good-token', audience: AUDIENCE });
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('returns 401 and does not call next() when the Authorization header is missing', async () => {
    const verifyIdToken = jest.fn();
    const middleware = loadMiddleware(verifyIdToken);
    const req = { headers: {} } as Request;
    const res = buildRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(verifyIdToken).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when the token fails verification (invalid/expired/wrong-audience)', async () => {
    const verifyIdToken = jest
      .fn()
      .mockRejectedValue(new Error('Wrong recipient, payload audience != requiredAudience'));
    const middleware = loadMiddleware(verifyIdToken);
    const req = { headers: { authorization: 'Bearer bad-token' } } as Request;
    const res = buildRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 403 when the token is valid but from an unexpected service account', async () => {
    const verifyIdToken = jest.fn().mockResolvedValue({
      getPayload: () => ({ email: 'attacker@evil.iam.gserviceaccount.com', email_verified: true }),
    });
    const middleware = loadMiddleware(verifyIdToken);
    const req = { headers: { authorization: 'Bearer good-token-wrong-sa' } } as Request;
    const res = buildRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
