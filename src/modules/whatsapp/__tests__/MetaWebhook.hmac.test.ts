import crypto from 'crypto';
import request from 'supertest';
import express, { Express, Request, Response } from 'express';
import Redis from 'ioredis-mock';
import MetaWebhookController from '../controllers/MetaWebhookController';
import MetaWebhookService from '../services/MetaWebhookService';
import { BullMqPublisher } from '../../../lib/transport/BullMqPublisher';
import { buildTestApp } from '../../../__tests__/helpers/buildTestApp';

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SECRET = 'a'.repeat(32);

/** Compute sha256=<hex> HMAC with a given secret over a Buffer or string. */
function sign(body: Buffer | string, secret = SECRET): string {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
  const hex = crypto.createHmac('sha256', secret).update(buf).digest('hex');
  return `sha256=${hex}`;
}

// ---------------------------------------------------------------------------
// Minimal valid payload that passes MetaWebhookSchema
// ---------------------------------------------------------------------------

const VALID_PAYLOAD = {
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
            messages: [
              {
                id: 'wamid-unique-001',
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

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

describe('MetaWebhookController — HMAC integration (PROD-HMAC-01..07 + PROD-EDGE-03)', () => {
  let app: Express;
  let queueStub: { add: jest.Mock };
  let service: MetaWebhookService;
  let controller: MetaWebhookController;
  let redis: InstanceType<typeof Redis>;
  // Backs the markerStore.setIfAbsent dedup stub so the same wamid key resolves
  // true once (new) then false (duplicate), mirroring the real atomic store.
  // Cleared per-test so each case starts with a clean dedup window.
  const seenMarkerKeys = new Set<string>();

  beforeAll(() => {
    process.env.META_APP_SECRET = SECRET;

    redis = new Redis() as any;

    // MetaSenderService is only used for rate-limit notifications; stub it out
    const metaSenderStub = {
      sendText: jest.fn().mockResolvedValue(undefined),
      sendTemplate: jest.fn().mockResolvedValue(true),
    } as any;

    queueStub = { add: jest.fn().mockResolvedValue(undefined) };

    // T18/T20: dedup + rate limiting moved off Redis onto IMarkerStore /
    // IRateLimitStore. setIfAbsent simulates the atomic insert-if-absent: a
    // wamid key returns true the first time (new) and false on repeat
    // (duplicate), so the PROD-HMAC-06 dedup assertion holds. rateLimitStore
    // stays permissive (under limit).
    const markerStore = {
      setIfAbsent: jest.fn(async (_tenantId: string, key: string) => {
        if (seenMarkerKeys.has(key)) return false;
        seenMarkerKeys.add(key);
        return true;
      }),
    } as any;
    const rateLimitStore = { isAllowed: jest.fn().mockResolvedValue(true) } as any;

    // T14: producers publish via IJobPublisher; the bullmq adapter still calls
    // `queueStub.add`, so the HMAC enqueue/no-enqueue assertions are unchanged.
    service = new MetaWebhookService(
      markerStore,
      rateLimitStore,
      metaSenderStub,
      new BullMqPublisher(queueStub as any, queueStub as any),
    );
    controller = new MetaWebhookController(service);
    app = buildTestApp({ controller });
  });

  afterAll(() => {
    redis.disconnect();
  });

  beforeEach(() => {
    queueStub.add.mockClear();
    seenMarkerKeys.clear();
  });

  // -------------------------------------------------------------------------
  // PROD-HMAC-01 — No signature header → 401
  // -------------------------------------------------------------------------
  it('[PROD-HMAC-01] No x-hub-signature-256 header → 401, queue.add not called', async () => {
    const body = JSON.stringify(VALID_PAYLOAD);

    const res = await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .send(body);

    expect(res.status).toBe(401);
    expect(queueStub.add).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // PROD-HMAC-02 — Header present but HMAC doesn't match body → 401
  // -------------------------------------------------------------------------
  it('[PROD-HMAC-02] Header present but HMAC mismatch → 401', async () => {
    const body = JSON.stringify(VALID_PAYLOAD);

    const res = await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set(
        'x-hub-signature-256',
        'sha256=deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
      )
      .send(body);

    expect(res.status).toBe(401);
    expect(queueStub.add).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // PROD-HMAC-03 — rawBody absent (app without verify option) → 401
  // -------------------------------------------------------------------------
  it('[PROD-HMAC-03] rawBody absent (no verify option in express.json) → 401', async () => {
    // Build a second express app that does NOT capture rawBody
    const bareApp = express();
    bareApp.use(express.json()); // no verify callback → req.rawBody stays undefined
    bareApp.post('/webhook', controller.receiveMessages);

    const bodyStr = JSON.stringify(VALID_PAYLOAD);
    const sig = sign(Buffer.from(bodyStr));

    const res = await request(bareApp)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', sig)
      .send(bodyStr);

    // Controller checks !rawBody first and returns 401
    expect(res.status).toBe(401);
    expect(queueStub.add).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // PROD-HMAC-04 — Valid HMAC but payload fails Yup schema → 400
  // -------------------------------------------------------------------------
  it('[PROD-HMAC-04] Valid HMAC but Yup-invalid payload → 400, queue.add not called', async () => {
    // Missing required "entry" field
    const badPayload = { object: 'whatsapp_business_account' };
    const bodyStr = JSON.stringify(badPayload);
    const sig = sign(Buffer.from(bodyStr));

    const res = await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', sig)
      .send(bodyStr);

    expect(res.status).toBe(400);
    expect(queueStub.add).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // PROD-HMAC-05 — Valid HMAC + valid payload → 200, queue.add called once
  // -------------------------------------------------------------------------
  it('[PROD-HMAC-05] Valid HMAC + valid payload → 200, queue.add called once', async () => {
    // Use a unique wamid so dedup does not interfere with HMAC-06
    const payload = JSON.parse(JSON.stringify(VALID_PAYLOAD));
    payload.entry[0].changes[0].value.messages[0].id = 'wamid-hmac05';

    const bodyStr = JSON.stringify(payload);
    const sig = sign(Buffer.from(bodyStr));

    const res = await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', sig)
      .send(bodyStr);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true });
    // handleIncoming is async-fired after 200; wait for the promise chain to settle
    await new Promise<void>((r) => setTimeout(r, 50).unref());
    expect(queueStub.add).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // PROD-HMAC-06 — Same wamid sent twice → queue.add called only once (dedup)
  // -------------------------------------------------------------------------
  it('[PROD-HMAC-06] Same wamid sent twice → queue.add called only once (Redis dedup)', async () => {
    const payload = JSON.parse(JSON.stringify(VALID_PAYLOAD));
    payload.entry[0].changes[0].value.messages[0].id = 'wamid-dedup-unique';

    const bodyStr = JSON.stringify(payload);
    const sig = sign(Buffer.from(bodyStr));

    // First request
    await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', sig)
      .send(bodyStr);

    // Second request — identical wamid
    await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', sig)
      .send(bodyStr);

    // Allow both handleIncoming calls to settle
    await new Promise<void>((r) => setTimeout(r, 100).unref());

    // Redis NX should have blocked the second enqueue
    expect(queueStub.add).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // PROD-HMAC-07 — HMAC computed with WRONG secret → 401 (sanity check)
  // -------------------------------------------------------------------------
  it('[PROD-HMAC-07] HMAC computed with wrong secret → 401', async () => {
    const bodyStr = JSON.stringify(VALID_PAYLOAD);
    // Intentionally sign with a different secret
    const wrongSig = sign(Buffer.from(bodyStr), 'b'.repeat(32));

    const res = await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', wrongSig)
      .send(bodyStr);

    expect(res.status).toBe(401);
    expect(queueStub.add).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // PROD-EDGE-03 — Header with sha1= prefix (wrong algo prefix) → 401
  // -------------------------------------------------------------------------
  it('[PROD-EDGE-03] x-hub-signature-256 with sha1= prefix → 401', async () => {
    const bodyStr = JSON.stringify(VALID_PAYLOAD);
    // Use sha1 prefix — even if the hash bytes happened to match, the length
    // differs so timingSafeEqual fails; in practice length check rejects it.
    const sha1Sig = `sha1=${crypto.createHmac('sha1', SECRET).update(bodyStr).digest('hex')}`;

    const res = await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', sha1Sig)
      .send(bodyStr);

    expect(res.status).toBe(401);
    expect(queueStub.add).not.toHaveBeenCalled();
  });
});
