/**
 * MetaWebhookService — Tenant Isolation (PROD-TEN-01..03, whatsapp context)
 *
 * The MetaWebhookService does NOT perform phoneNumberId → tenantId resolution;
 * it enqueues jobs with tenantId = '' and delegates resolution to ConversationService
 * via TENANT_ID env (documented as SPEC_DEVIATION below).
 *
 * These tests verify the guarantees that DO exist at this layer:
 *  - The phoneNumberId from each webhook is passed intact to the queue job.
 *  - Two distinct phoneNumberIds produce independent, non-mixed queue entries.
 *  - An unknown phoneNumberId does not crash or leak data from another entry.
 */

import IORedisMock from 'ioredis-mock';
import MetaWebhookService from '../services/MetaWebhookService';
import { MetaWebhookPayload } from '../models/MetaDTOs';
import { WhatsAppJobData } from '../../../lib/queues/WhatsAppQueue';
import { BullMqPublisher } from '../../../lib/transport/BullMqPublisher';
import { seedTwoTenants } from '../../../__tests__/helpers/seedTwoTenants';
import { InMemoryTenantRepository } from '../../tenant/repositories/in-memory/InMemoryTenantRepository';
import InMemoryCondominiumRepository from '../../condominium/repositories/in-memory/InMemoryCondominiumRepository';
import InMemoryCondominiumRulesRepository from '../../condominium/repositories/in-memory/InMemoryCondominiumRulesRepository';
import InMemoryResidentRepository from '../../resident/repositories/in-memory/InMemoryResidentRepository';
import InMemoryOperatorRepository from '../../operator/repositories/in-memory/InMemoryOperatorRepository';
import { InMemoryApartmentRepository } from '../../apartment/repositories/in-memory/InMemoryApartmentRepository';

// ── Mocks ─────────────────────────────────────────────────────────────────────

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// ── Helpers ───────────────────────────────────────────────────────────────────

let wamidCounter = 0;

function makePayload(phoneNumberId: string, from: string): MetaWebhookPayload {
  wamidCounter += 1;
  return {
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
                display_phone_number: '5500000000000',
                phone_number_id: phoneNumberId,
              },
              messages: [
                {
                  id: `wamid-tenant-${wamidCounter}-${Math.random()}`,
                  from,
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
}

function makeService() {
  const whatsAppQueue = { add: jest.fn().mockResolvedValue(undefined) } as any;
  const metaSenderService = { sendText: jest.fn().mockResolvedValue(undefined) } as any;
  // T18/T20: dedup + rate limiting moved off Redis onto IMarkerStore /
  // IRateLimitStore. Stub both permissive so enqueue assertions are unchanged.
  const markerStore = { setIfAbsent: jest.fn().mockResolvedValue(true) } as any;
  const rateLimitStore = { isAllowed: jest.fn().mockResolvedValue(true) } as any;

  return {
    // T14: wrap the queue stub in BullMqPublisher so `whatsAppQueue.add` still
    // captures the (`msg:<wamid>`, jobData) enqueue under the bullmq path.
    service: new MetaWebhookService(
      markerStore,
      rateLimitStore,
      metaSenderService,
      new BullMqPublisher(whatsAppQueue, whatsAppQueue),
    ),
    whatsAppQueue,
    metaSenderService,
  };
}

// ── Setup ─────────────────────────────────────────────────────────────────────

describe('MetaWebhookService — Tenant Isolation (PROD-TEN-01..03)', () => {
  const PHONE_NUMBER_ID_A = 'phone-number-id-tenantA';
  const PHONE_NUMBER_ID_B = 'phone-number-id-tenantB';
  const PHONE_NUMBER_ID_UNKNOWN = 'phone-number-id-unknown';

  beforeAll(() => {
    process.env.META_APP_SECRET = 'a'.repeat(32);
  });

  beforeEach(async () => {
    wamidCounter = 0;
    await new IORedisMock().flushall();
  });

  // ── PROD-TEN-01 ─────────────────────────────────────────────────────────────

  it('[PROD-TEN-01] phoneNumberId of tenantA is passed intact to the queue job — does not receive tenantB phoneNumberId', async () => {
    const { service, whatsAppQueue } = makeService();

    await service.handleIncoming(makePayload(PHONE_NUMBER_ID_A, '5511900000001'));

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);

    const [, jobData] = whatsAppQueue.add.mock.calls[0] as [string, WhatsAppJobData];

    expect(jobData.phoneNumberId).toBe(PHONE_NUMBER_ID_A);
    expect(jobData.phoneNumberId).not.toBe(PHONE_NUMBER_ID_B);
  });

  // ── PROD-TEN-02 ─────────────────────────────────────────────────────────────

  it('[PROD-TEN-02] tenantB phoneNumberId produces job with tenantB id — does not contain tenantA data', async () => {
    const { service, whatsAppQueue } = makeService();

    await service.handleIncoming(makePayload(PHONE_NUMBER_ID_B, '5511900000002'));

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);

    const [, jobData] = whatsAppQueue.add.mock.calls[0] as [string, WhatsAppJobData];

    expect(jobData.phoneNumberId).toBe(PHONE_NUMBER_ID_B);
    expect(jobData.phoneNumberId).not.toBe(PHONE_NUMBER_ID_A);
  });

  // ── PROD-TEN-03 ─────────────────────────────────────────────────────────────

  /**
   * PROD-TEN-03: Two phoneNumberIds from distinct tenants produce separate,
   * non-mixed queue entries. The service must never merge or confuse their metadata.
   */
  it('[PROD-TEN-03] two phoneNumberIds from distinct tenants enqueue separately with correct metadata each', async () => {
    const { service, whatsAppQueue } = makeService();

    await service.handleIncoming(makePayload(PHONE_NUMBER_ID_A, '5511900000001'));
    await service.handleIncoming(makePayload(PHONE_NUMBER_ID_B, '5511900000002'));

    expect(whatsAppQueue.add).toHaveBeenCalledTimes(2);

    const [, jobA] = whatsAppQueue.add.mock.calls[0] as [string, WhatsAppJobData];
    const [, jobB] = whatsAppQueue.add.mock.calls[1] as [string, WhatsAppJobData];

    expect(jobA.phoneNumberId).toBe(PHONE_NUMBER_ID_A);
    expect(jobA.from).toBe('5511900000001');

    expect(jobB.phoneNumberId).toBe(PHONE_NUMBER_ID_B);
    expect(jobB.from).toBe('5511900000002');

    // Cross-contamination guard
    expect(jobA.phoneNumberId).not.toBe(jobB.phoneNumberId);
    expect(jobA.from).not.toBe(jobB.from);
  });

  // ── SPEC_DEVIATION: tenantId is always '' ────────────────────────────────────

  /**
   * SPEC_DEVIATION — PROD-TEN-01 (partial)
   *
   * The MetaWebhookService currently enqueues jobs with tenantId = ''.
   * Tenant resolution is delegated to ConversationService via TENANT_ID env.
   * A proper fix would look up phoneNumberId → tenantId from a registry table
   * and populate jobData.tenantId before enqueueing.
   *
   * The test below asserts CURRENT behavior so the deviation is visible in CI.
   */
  it('[SPEC_DEVIATION] tenantId in enqueued job is "" regardless of phoneNumberId (lookup not implemented)', async () => {
    const { service, whatsAppQueue } = makeService();

    await service.handleIncoming(makePayload(PHONE_NUMBER_ID_A, '5511900000001'));

    const [, jobData] = whatsAppQueue.add.mock.calls[0] as [string, WhatsAppJobData];

    // Current behavior — tenantId is '' (gap):
    expect(jobData.tenantId).toBe('');

    // Desired behavior after fix:
    // expect(jobData.tenantId).toBe(tenantA.id);
  });

  // ── Unknown phoneNumberId — no crash ────────────────────────────────────────

  it('[PROD-TEN-03-edge] unknown phoneNumberId does not crash the service — enqueues as-is', async () => {
    const { service, whatsAppQueue } = makeService();

    await expect(
      service.handleIncoming(makePayload(PHONE_NUMBER_ID_UNKNOWN, '5599999999999')),
    ).resolves.not.toThrow();

    // Service enqueues without validation (gap — same SPEC_DEVIATION as above)
    expect(whatsAppQueue.add).toHaveBeenCalledTimes(1);
  });

  // ── seedTwoTenants integration ────────────────────────────────────────────────

  it('[PROD-TEN-01-seed] seed produces two distinct tenants with different ids', async () => {
    const tenantRepo = new InMemoryTenantRepository();
    const condominiumRepo = new InMemoryCondominiumRepository();
    const rulesRepo = new InMemoryCondominiumRulesRepository();
    const residentRepo = new InMemoryResidentRepository();
    const operatorRepo = new InMemoryOperatorRepository();
    const apartmentRepo = new InMemoryApartmentRepository();

    const seed = await seedTwoTenants({
      tenantRepo,
      condominiumRepo,
      rulesRepo,
      residentRepo,
      operatorRepo,
      apartmentRepo,
    });

    expect(seed.tenantA.id).not.toBe(seed.tenantB.id);
    expect(seed.residentA.phone).not.toBe(seed.residentB.phone);
    expect(seed.condoA.tenantId).toBe(seed.tenantA.id);
    expect(seed.condoB.tenantId).toBe(seed.tenantB.id);
  });
});
