import express, { RequestHandler } from 'express';
import request from 'supertest';
import { createPushRouter, PushHandlers, decodePubSubEnvelope } from '../push';
import { createOidcPushAuth } from '../../middlewares/oidcPushAuth';
import { LockContentionError } from '../../lib/errors/LockContentionError';
import type { WhatsAppJobData } from '../../lib/queues/WhatsAppQueue';
import type { SituatorEventsJobData } from '../../lib/queues/SituatorEventsQueue';
import type { ReviewJobData } from '../../lib/queues/ReviewQueue';
import type { SituatorPersonEvent } from '../../modules/situator/models/SituatorDTOs';

// GCR-07 / GCR-12 / GCR-13 — worker push routes.

const passAuth: RequestHandler = (_req, _res, next) => next();

const makeHandlers = (overrides: Partial<PushHandlers> = {}): PushHandlers => ({
  processWhatsApp: jest.fn().mockResolvedValue(undefined),
  processSituator: jest.fn().mockResolvedValue(undefined),
  dispatchReview: jest.fn().mockResolvedValue(undefined),
  purgeRetention: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

const buildApp = (handlers: PushHandlers, auth: RequestHandler = passAuth) => {
  const app = express();
  app.use(express.json());
  app.use(createPushRouter(handlers, auth));

  return app;
};

const pubsubEnvelope = (payload: unknown) => ({
  message: {
    data: Buffer.from(JSON.stringify(payload)).toString('base64'),
    messageId: 'msg-1',
  },
  subscription: 'projects/guardian-demo/subscriptions/whatsapp-push',
});

const whatsAppJob: WhatsAppJobData = {
  tenantId: '',
  phoneNumberId: 'pn-123',
  from: '5511999999999',
  wamid: 'wamid.ABC123',
  type: 'text',
  text: 'oi',
  timestamp: '1700000000',
  contactName: 'Ana',
};

const situatorJob: SituatorEventsJobData = {
  events: [{ type: 'person', subtype: 1, accountId: 42, personId: 7 } as SituatorPersonEvent],
};

const reviewJob: ReviewJobData = {
  phone: '5511999999999',
  tenantId: 'tenant-1',
  sessionId: 'session-1',
  escalationId: 'esc-1',
};

describe('decodePubSubEnvelope', () => {
  it('decodes the base64 message.data back into the original job', () => {
    const decoded = decodePubSubEnvelope<WhatsAppJobData>(pubsubEnvelope(whatsAppJob));

    expect(decoded).toEqual(whatsAppJob);
  });

  it('throws on an envelope without message.data', () => {
    expect(() => decodePubSubEnvelope({})).toThrow('Invalid Pub/Sub push envelope');
  });
});

describe('worker push routes (GCR-07/12)', () => {
  it('POST /push/whatsapp decodes the envelope and invokes processMessage (204)', async () => {
    const handlers = makeHandlers();
    const res = await request(buildApp(handlers))
      .post('/push/whatsapp')
      .send(pubsubEnvelope(whatsAppJob));

    expect(res.status).toBe(204);
    expect(handlers.processWhatsApp).toHaveBeenCalledWith(whatsAppJob);
  });

  it('POST /push/situator decodes the envelope and invokes processEvents (204)', async () => {
    const handlers = makeHandlers();
    const res = await request(buildApp(handlers))
      .post('/push/situator')
      .send(pubsubEnvelope(situatorJob));

    expect(res.status).toBe(204);
    expect(handlers.processSituator).toHaveBeenCalledWith(situatorJob);
  });

  it('POST /push/review forwards the raw Cloud Tasks body to dispatch (204)', async () => {
    const handlers = makeHandlers();
    const res = await request(buildApp(handlers)).post('/push/review').send(reviewJob);

    expect(res.status).toBe(204);
    expect(handlers.dispatchReview).toHaveBeenCalledWith(reviewJob);
  });

  it('POST /push/retention triggers the purge (204)', async () => {
    const handlers = makeHandlers();
    const res = await request(buildApp(handlers)).post('/push/retention').send({});

    expect(res.status).toBe(204);
    expect(handlers.purgeRetention).toHaveBeenCalledTimes(1);
  });

  it('returns 400 on a malformed Pub/Sub envelope without invoking the handler', async () => {
    const handlers = makeHandlers();
    const res = await request(buildApp(handlers))
      .post('/push/whatsapp')
      .send({ not: 'an envelope' });

    expect(res.status).toBe(400);
    expect(handlers.processWhatsApp).not.toHaveBeenCalled();
  });

  it('returns 500 when the handler throws (transient → Pub/Sub retries)', async () => {
    const handlers = makeHandlers({
      processWhatsApp: jest.fn().mockRejectedValue(new Error('downstream boom')),
    });
    const res = await request(buildApp(handlers))
      .post('/push/whatsapp')
      .send(pubsubEnvelope(whatsAppJob));

    expect(res.status).toBe(500);
  });

  it('returns 429 (not 500) on LockContentionError → soft retry/redelivery (GCR-19)', async () => {
    const handlers = makeHandlers({
      processWhatsApp: jest.fn().mockRejectedValue(new LockContentionError(whatsAppJob.wamid)),
    });
    const res = await request(buildApp(handlers))
      .post('/push/whatsapp')
      .send(pubsubEnvelope(whatsAppJob));

    expect(res.status).toBe(429);
  });

  // Idempotency: the route forwards each delivery unchanged. Exactly-once reply is
  // enforced downstream (ConversationService `replied:<wamid>` marker + the API-side
  // wamid dedup in MetaWebhookService) — covered by those modules' own tests.
  it('forwards duplicate Pub/Sub deliveries unchanged to the handler', async () => {
    const handlers = makeHandlers();
    const app = buildApp(handlers);

    await request(app).post('/push/whatsapp').send(pubsubEnvelope(whatsAppJob));
    await request(app).post('/push/whatsapp').send(pubsubEnvelope(whatsAppJob));

    expect(handlers.processWhatsApp).toHaveBeenCalledTimes(2);
    expect(handlers.processWhatsApp).toHaveBeenNthCalledWith(1, whatsAppJob);
    expect(handlers.processWhatsApp).toHaveBeenNthCalledWith(2, whatsAppJob);
  });
});

describe('worker push routes — OIDC enforcement (GCR-13)', () => {
  it('rejects an unauthenticated POST with 401 and never reaches the handler', async () => {
    const handlers = makeHandlers();
    const rejectingClient = { verifyIdToken: jest.fn() } as never;
    const app = buildApp(handlers, createOidcPushAuth(rejectingClient));

    const res = await request(app).post('/push/whatsapp').send(pubsubEnvelope(whatsAppJob));

    expect(res.status).toBe(401);
    expect(handlers.processWhatsApp).not.toHaveBeenCalled();
  });
});
