import { InMemorySessionRepository } from '../InMemorySessionRepository';
import { Session } from '../../../models/Session';

function makeSession(overrides: Partial<Session>): Session {

    return {
        id: crypto.randomUUID(),
        tenantId: 'tenant-1',
        phone: '5511999999999',
        status: 'ACTIVE',
        residentId: null,
        lastWamid: null,
        startedAt: new Date('2024-06-01'),
        closedAt: null,
        updatedAt: new Date(),
        ...overrides,
    };
}

describe('InMemorySessionRepository — countByStatus', () => {

    let repo: InMemorySessionRepository;

    beforeEach(() => {

        repo = new InMemorySessionRepository();
    });

    it('returns 0 when storage is empty', async () => {

        const result = await repo.countByStatus('tenant-1', 'ACTIVE', new Date('2024-01-01'));

        expect(result).toBe(0);
    });

    it('counts sessions matching tenantId and status', async () => {

        repo.storage.push(
            makeSession({ status: 'ACTIVE' }),
            makeSession({ status: 'ACTIVE' }),
            makeSession({ status: 'CLOSED' }),
        );

        const result = await repo.countByStatus('tenant-1', 'ACTIVE', new Date('2024-01-01'));

        expect(result).toBe(2);
    });

    it('isolates by tenantId', async () => {

        repo.storage.push(makeSession({ tenantId: 'tenant-2', status: 'ACTIVE' }));

        const result = await repo.countByStatus('tenant-1', 'ACTIVE', new Date('2024-01-01'));

        expect(result).toBe(0);
    });

    it('filters sessions started before since date', async () => {

        repo.storage.push(
            makeSession({ startedAt: new Date('2024-01-01'), status: 'ACTIVE' }),
            makeSession({ startedAt: new Date('2024-07-01'), status: 'ACTIVE' }),
        );

        const result = await repo.countByStatus('tenant-1', 'ACTIVE', new Date('2024-06-01'));

        expect(result).toBe(1);
    });

    it('returns 0 for future status values (RESOLVED_AGENT) not yet in SessionStatus enum', async () => {

        repo.storage.push(makeSession({ status: 'ACTIVE' }));

        const result = await repo.countByStatus('tenant-1', 'RESOLVED_AGENT', new Date('2024-01-01'));

        expect(result).toBe(0);
    });

    it('returns 0 for RESOLVED_HUMAN (future enum value)', async () => {

        repo.storage.push(makeSession({ status: 'CLOSED' }));

        const result = await repo.countByStatus('tenant-1', 'RESOLVED_HUMAN', new Date('2024-01-01'));

        expect(result).toBe(0);
    });
});

describe('InMemorySessionRepository — countTotal', () => {

    let repo: InMemorySessionRepository;

    beforeEach(() => {

        repo = new InMemorySessionRepository();
    });

    it('returns 0 when storage is empty', async () => {

        const result = await repo.countTotal('tenant-1', new Date('2024-01-01'));

        expect(result).toBe(0);
    });

    it('counts all sessions for tenant regardless of status', async () => {

        repo.storage.push(
            makeSession({ status: 'ACTIVE' }),
            makeSession({ status: 'CLOSED' }),
            makeSession({ status: 'ESCALATED' }),
        );

        const result = await repo.countTotal('tenant-1', new Date('2024-01-01'));

        expect(result).toBe(3);
    });

    it('isolates by tenantId', async () => {

        repo.storage.push(
            makeSession({ tenantId: 'tenant-1' }),
            makeSession({ tenantId: 'tenant-2' }),
        );

        const result = await repo.countTotal('tenant-1', new Date('2024-01-01'));

        expect(result).toBe(1);
    });

    it('filters sessions started before since date', async () => {

        repo.storage.push(
            makeSession({ startedAt: new Date('2024-01-01') }),
            makeSession({ startedAt: new Date('2024-05-31') }),
            makeSession({ startedAt: new Date('2024-07-01') }),
        );

        const result = await repo.countTotal('tenant-1', new Date('2024-06-01'));

        expect(result).toBe(1);
    });

    it('includes session started exactly at since boundary', async () => {

        const boundary = new Date('2024-06-01');

        repo.storage.push(makeSession({ startedAt: boundary }));

        const result = await repo.countTotal('tenant-1', boundary);

        expect(result).toBe(1);
    });
});
