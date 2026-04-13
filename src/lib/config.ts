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

export const config = {
    jwtSecret: required('JWT_SECRET', 32),
    adminSecret: required('ADMIN_SECRET'),
    situatorWebhookToken: required('SITUATOR_WEBHOOK_TOKEN'),
    situatorToken: required('SITUATOR_TOKEN'),
    situatorBaseUrl: required('SITUATOR_BASE_URL'),
};
