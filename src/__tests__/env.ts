process.env.JWT_SECRET = 'test-jwt-secret-32-chars-exactly!!';
process.env.ADMIN_SECRET = 'test-admin-secret';
process.env.SITUATOR_WEBHOOK_TOKEN = 'valid-token-32-chars-exactly!!';
process.env.SITUATOR_TOKEN = 'test-situator-token';
process.env.SITUATOR_BASE_URL = 'http://localhost:9999';

// Operationally critical vars now validated at boot by src/lib/config.ts (GR-1).
// Defined here so the suite — many modules evaluate `config` at import — still loads.
process.env.TENANT_ID = 'tenant-test';
process.env.META_APP_SECRET = 'test-meta-app-secret';
process.env.META_ACCESS_TOKEN = 'test-meta-access-token';
process.env.META_PHONE_NUMBER_ID = 'test-meta-phone-id';
process.env.GCP_PROJECT_ID = 'test-gcp-project';
process.env.GCS_BUCKET = 'test-gcs-bucket';
process.env.GEMINI_MODEL = 'gemini-2.5-flash';
