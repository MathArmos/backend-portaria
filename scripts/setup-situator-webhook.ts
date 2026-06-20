import 'dotenv/config';
import SituatorAuthService from '../src/modules/situator/services/SituatorAuthService';

// ---------------------------------------------------------------------------
// Config — set these env vars before running:
//
//   SITUATOR_BASE_URL          required — Situator server base URL
//   SITUATOR_TOKEN             required — fixed auth token
//   SITUATOR_WEBHOOK_TOKEN     required — random token the Guardian generates
//   SITUATOR_WEBHOOK_URL       required — public URL of POST /api/situator/events
//   SITUATOR_WEBHOOK_ID        optional — if already registered, skips step 2
//
//   SITUATOR_WEBHOOK_DOOR_IDS  optional — comma-separated "serverId:doorId" pairs
//                                         e.g. "1001:1,1002:1"
//   SITUATOR_WEBHOOK_EVENT_IDS optional — comma-separated event IDs
//                                         e.g. "11,12"
// ---------------------------------------------------------------------------

const REQUIRED_VARS = [
  'SITUATOR_BASE_URL',
  'SITUATOR_TOKEN',
  'SITUATOR_WEBHOOK_TOKEN',
  'SITUATOR_WEBHOOK_URL',
];

function assertEnv(): void {
  const missing = REQUIRED_VARS.filter((v) => !process.env[v]);

  if (missing.length > 0) {
    console.error(`\n[setup-webhook] Missing required env vars: ${missing.join(', ')}\n`);
    process.exit(1);
  }
}

async function request(
  authService: SituatorAuthService,
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> {
  const baseUrl = process.env.SITUATOR_BASE_URL!;
  const cookie = await authService.getCookieHeader();

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401) {
    authService.invalidate();
    throw new Error(`[setup-webhook] Auth failed on ${method} ${path}`);
  }

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`[setup-webhook] ${method} ${path} → ${response.status}: ${text}`);
  }

  return response;
}

async function registerWebhook(authService: SituatorAuthService): Promise<number> {
  console.log('\n[1/3] Registering webhook in Situator...');

  const body = {
    active: true,
    name: 'Guardian Agent',
    token: process.env.SITUATOR_WEBHOOK_TOKEN!,
    description: 'Integração Guardian Agent — Portaria Exemplo',
    url: process.env.SITUATOR_WEBHOOK_URL!,
  };

  const response = await request(authService, 'POST', '/api/webhooks', body);
  const json = (await response.json()) as { id: number };

  console.log(`    Webhook registered. ID: ${json.id}`);
  console.log(`\n    Add to your .env:\n    SITUATOR_WEBHOOK_ID=${json.id}\n`);

  return json.id;
}

async function listAndConfigureDoors(
  authService: SituatorAuthService,
  webhookId: number,
): Promise<void> {
  console.log('[2/3] Configuring doors...');

  const listResponse = await request(authService, 'GET', `/api/webhooks/${webhookId}/doors`);
  const listJson = (await listResponse.json()) as {
    doors?: { serverId: number; doorId: number; name?: string }[];
  };
  const available = listJson.doors ?? [];

  if (available.length === 0) {
    console.log('    No doors available in Situator. Skipping.');
    return;
  }

  console.log('    Available doors:');

  for (const door of available) {
    console.log(
      `      serverId=${door.serverId}  doorId=${door.doorId}  name="${door.name ?? ''}"`,
    );
  }

  const doorIdsEnv = process.env.SITUATOR_WEBHOOK_DOOR_IDS;

  if (!doorIdsEnv) {
    console.log('\n    SITUATOR_WEBHOOK_DOOR_IDS not set — skipping door registration.');
    console.log('    Set it as "serverId:doorId" pairs (comma-separated) and re-run.\n');
    return;
  }

  const doors = doorIdsEnv.split(',').map((pair) => {
    const [serverId, doorId] = pair.trim().split(':').map(Number);

    return { serverId, doorId };
  });

  await request(authService, 'PUT', `/api/webhooks/${webhookId}/doors`, { doors });

  console.log(`    Registered ${doors.length} door(s).\n`);
}

async function listAndConfigureEvents(
  authService: SituatorAuthService,
  webhookId: number,
): Promise<void> {
  console.log('[3/3] Configuring events...');

  const listResponse = await request(authService, 'GET', `/api/webhooks/${webhookId}/events`);
  const listJson = (await listResponse.json()) as { events?: { eventId: number; name?: string }[] };
  const available = listJson.events ?? [];

  if (available.length === 0) {
    console.log('    No events available in Situator. Skipping.');
    return;
  }

  console.log('    Available events:');

  for (const event of available) {
    console.log(`      eventId=${event.eventId}  name="${event.name ?? ''}"`);
  }

  const eventIdsEnv = process.env.SITUATOR_WEBHOOK_EVENT_IDS;

  if (!eventIdsEnv) {
    console.log('\n    SITUATOR_WEBHOOK_EVENT_IDS not set — skipping event registration.');
    console.log('    Set it as event IDs (comma-separated) and re-run.\n');
    return;
  }

  const events = eventIdsEnv.split(',').map((id) => ({ eventId: Number(id.trim()) }));

  await request(authService, 'PUT', `/api/webhooks/${webhookId}/events`, { events });

  console.log(`    Registered ${events.length} event(s).\n`);
}

async function main(): Promise<void> {
  assertEnv();

  const authService = new SituatorAuthService();

  let webhookId: number;

  const existingId = process.env.SITUATOR_WEBHOOK_ID;

  if (existingId) {
    webhookId = Number(existingId);
    console.log(`\n[1/3] SITUATOR_WEBHOOK_ID already set (${webhookId}). Skipping registration.`);
  } else {
    webhookId = await registerWebhook(authService);
  }

  await listAndConfigureDoors(authService, webhookId);
  await listAndConfigureEvents(authService, webhookId);

  console.log('[setup-webhook] Done.\n');
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
