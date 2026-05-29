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
