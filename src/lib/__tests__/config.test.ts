describe('config — requiredIntMin (LGPD floor)', () => {

    const original = process.env.LGPD_RETENTION_DAYS_MESSAGES;

    afterEach(() => {
        if (original === undefined) {
            delete process.env.LGPD_RETENTION_DAYS_MESSAGES;
        } else {
            process.env.LGPD_RETENTION_DAYS_MESSAGES = original;
        }
    });

    it('[AC-02-3] throws when LGPD_RETENTION_DAYS_MESSAGES < 30 (floor violation)', () => {
        process.env.LGPD_RETENTION_DAYS_MESSAGES = '10';
        expect(() => {
            jest.isolateModules(() => {
                require('../config');
            });
        }).toThrow('must be at least 30 (LGPD floor)');
    });

    it('[AC-02-5] accepts LGPD_RETENTION_DAYS_MESSAGES = 30 (exact floor)', () => {
        process.env.LGPD_RETENTION_DAYS_MESSAGES = '30';
        let retentionDays: number | undefined;
        jest.isolateModules(() => {
            const { config } = require('../config') as typeof import('../config');
            retentionDays = config.lgpdRetentionDaysMessages;
        });
        expect(retentionDays).toBe(30);
    });

    it('[AC-04-ceiling] throws when LGPD_RETENTION_DAYS_MESSAGES > 3650 (ceiling violation)', () => {
        process.env.LGPD_RETENTION_DAYS_MESSAGES = '3651';
        expect(() => {
            jest.isolateModules(() => {
                require('../config');
            });
        }).toThrow('must be at most 3650 (LGPD ceiling)');
    });

    it('[AC-04-ceiling-exact] accepts LGPD_RETENTION_DAYS_MESSAGES = 3650 (exact ceiling)', () => {
        process.env.LGPD_RETENTION_DAYS_MESSAGES = '3650';
        let retentionDays: number | undefined;
        jest.isolateModules(() => {
            const { config } = require('../config') as typeof import('../config');
            retentionDays = config.lgpdRetentionDaysMessages;
        });
        expect(retentionDays).toBe(3650);
    });

    it('[AC-02-nan] throws when LGPD_RETENTION_DAYS_MESSAGES is not a valid integer ("abc")', () => {
        // parseInt('30 days', 10) = 30 (greedy parse); use fully non-numeric string to trigger NaN
        process.env.LGPD_RETENTION_DAYS_MESSAGES = 'abc';
        expect(() => {
            jest.isolateModules(() => {
                require('../config');
            });
        }).toThrow('must be a valid integer');
    });

    it('[AC-02-4] defaults to 90 when LGPD_RETENTION_DAYS_MESSAGES is not set', () => {
        delete process.env.LGPD_RETENTION_DAYS_MESSAGES;
        let retentionDays: number | undefined;
        jest.isolateModules(() => {
            const { config } = require('../config') as typeof import('../config');
            retentionDays = config.lgpdRetentionDaysMessages;
        });
        expect(retentionDays).toBe(90);
    });
});

describe('config — fail-fast on operationally critical env vars (GR-1)', () => {
    const CRITICAL_VARS = [
        'TENANT_ID',
        'META_APP_SECRET',
        'META_ACCESS_TOKEN',
        'META_PHONE_NUMBER_ID',
        'GCP_PROJECT_ID',
        'GCS_BUCKET',
        'GEMINI_MODEL',
    ] as const;

    const snapshot: Record<string, string | undefined> = {};

    beforeEach(() => {
        for (const name of CRITICAL_VARS) {
            snapshot[name] = process.env[name];
        }
    });

    afterEach(() => {
        for (const name of CRITICAL_VARS) {
            if (snapshot[name] === undefined) {
                delete process.env[name];
            } else {
                process.env[name] = snapshot[name];
            }
        }
    });

    it.each(CRITICAL_VARS)('[GR-1] throws naming %s when it is unset', (name) => {
        delete process.env[name];
        expect(() => {
            jest.isolateModules(() => {
                require('../config');
            });
        }).toThrow(`Missing required environment variable: ${name}`);
    });

    it('[GR-1] loads cleanly when all critical vars are present', () => {
        let loaded: typeof import('../config').config | undefined;
        jest.isolateModules(() => {
            loaded = (require('../config') as typeof import('../config')).config;
        });
        expect(loaded?.tenantId).toBe(process.env.TENANT_ID);
        expect(loaded?.geminiModel).toBe(process.env.GEMINI_MODEL);
    });
});
