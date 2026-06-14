const required = (name: string, minLength?: number): string => {
    const value = process.env[name];

    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }

    if (minLength && value.length < minLength) {
        throw new Error(`Environment variable ${name} must be at least ${minLength} characters long`);
    }

    return value;
};

const requiredIntMin = (name: string, defaultValue: number, min: number, max?: number): number => {
    const raw = process.env[name] ?? String(defaultValue);
    const value = parseInt(raw, 10);
    if (Number.isNaN(value)) {
        throw new Error(`Environment variable ${name} must be a valid integer`);
    }
    if (value < min) {
        throw new Error(`${name} must be at least ${min} (LGPD floor)`);
    }
    if (max !== undefined && value > max) {
        throw new Error(`${name} must be at most ${max} (LGPD ceiling)`);
    }
    return value;
};

export const config = {
    jwtSecret: required('JWT_SECRET', 32),
    adminSecret: required('ADMIN_SECRET'),
    situatorWebhookToken: required('SITUATOR_WEBHOOK_TOKEN'),
    situatorToken: required('SITUATOR_TOKEN'),
    situatorBaseUrl: required('SITUATOR_BASE_URL'),
    lgpdRetentionDaysMessages: requiredIntMin('LGPD_RETENTION_DAYS_MESSAGES', 90, 30, 3650),
    // Operationally critical vars (GR-1): fail fast at boot instead of silently
    // discarding messages at runtime. Consumers keep their own lazy guards (defense in depth).
    tenantId: required('TENANT_ID'),
    metaAppSecret: required('META_APP_SECRET'),
    metaAccessToken: required('META_ACCESS_TOKEN'),
    metaPhoneNumberId: required('META_PHONE_NUMBER_ID'),
    gcpProjectId: required('GCP_PROJECT_ID'),
    gcsBucket: required('GCS_BUCKET'),
    geminiModel: required('GEMINI_MODEL'),
};
