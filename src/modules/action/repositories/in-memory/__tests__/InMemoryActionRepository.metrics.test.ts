import { InMemoryActionRepository } from '../InMemoryActionRepository';
import { Action } from '../../../models/Action';

function makeAction(overrides: Partial<Action>): Action {

    return {
        id: crypto.randomUUID(),
        tenantId: 'tenant-1',
        sessionId: 'session-1',
        type: 'REGISTER_ACCESS',
        payload: {},
        result: {},
        status: 'EXECUTED',
        executedAt: new Date('2024-06-01'),
        createdAt: new Date('2024-06-01'),
        ...overrides,
    };
}

describe('InMemoryActionRepository — countByTypeAndStatus', () => {

    let repo: InMemoryActionRepository;

    beforeEach(() => {

        repo = new InMemoryActionRepository();
    });

    it('returns 0 when storage is empty', async () => {

        const result = await repo.countByTypeAndStatus('tenant-1', 'REGISTER_ACCESS', 'EXECUTED', new Date('2024-01-01'));

        expect(result).toBe(0);
    });

    it('counts actions matching tenantId, type, and status', async () => {

        repo.storage.push(
            makeAction({}),
            makeAction({}),
            makeAction({ type: 'ESCALATE_TO_OPERATOR' }),
        );

        const result = await repo.countByTypeAndStatus('tenant-1', 'REGISTER_ACCESS', 'EXECUTED', new Date('2024-01-01'));

        expect(result).toBe(2);
    });

    it('does not count actions with a different status', async () => {

        repo.storage.push(makeAction({ status: 'FAILED', executedAt: new Date('2024-06-01') }));

        const result = await repo.countByTypeAndStatus('tenant-1', 'REGISTER_ACCESS', 'EXECUTED', new Date('2024-01-01'));

        expect(result).toBe(0);
    });

    it('isolates by tenantId', async () => {

        repo.storage.push(makeAction({ tenantId: 'tenant-2' }));

        const result = await repo.countByTypeAndStatus('tenant-1', 'REGISTER_ACCESS', 'EXECUTED', new Date('2024-01-01'));

        expect(result).toBe(0);
    });

    it('filters by since date using executedAt', async () => {

        repo.storage.push(
            makeAction({ executedAt: new Date('2024-01-01') }),
            makeAction({ executedAt: new Date('2024-07-01') }),
        );

        const result = await repo.countByTypeAndStatus('tenant-1', 'REGISTER_ACCESS', 'EXECUTED', new Date('2024-06-01'));

        expect(result).toBe(1);
    });

    it('excludes actions with null executedAt even when status matches', async () => {

        repo.storage.push(makeAction({ status: 'PENDING', executedAt: null, result: null }));

        const result = await repo.countByTypeAndStatus('tenant-1', 'REGISTER_ACCESS', 'PENDING', new Date('2024-01-01'));

        expect(result).toBe(0);
    });

    it('includes action with executedAt exactly at since boundary', async () => {

        const boundary = new Date('2024-06-01');

        repo.storage.push(makeAction({ executedAt: boundary }));

        const result = await repo.countByTypeAndStatus('tenant-1', 'REGISTER_ACCESS', 'EXECUTED', boundary);

        expect(result).toBe(1);
    });
});
