import InMemoryEscalationRepository from '../InMemoryEscalationRepository';
import { Escalation, EscalationReason } from '../../../models/Escalation';

function makeEscalation(id: string, tenantId: string, reason: EscalationReason, createdAt: Date): Escalation {

    return {
        id,
        tenantId,
        sessionId: 'session-1',
        residentId: 'resident-1',
        reason,
        contextSummary: 'test summary',
        status: 'PENDING',
        learning: undefined,
        createdAt,
        updatedAt: createdAt,
    };
}

const DATE_BEFORE = new Date('2024-01-01');
const DATE_IN_RANGE = new Date('2024-06-01');
const DATE_AFTER = new Date('2024-07-01');
const SINCE = new Date('2024-06-01');

describe('InMemoryEscalationRepository — groupByReason', () => {

    let repo: InMemoryEscalationRepository;

    beforeEach(() => {

        repo = new InMemoryEscalationRepository();
    });

    it('returns empty array when storage is empty', async () => {

        const result = await repo.groupByReason('tenant-1', SINCE);

        expect(result).toEqual([]);
    });

    it('groups escalations by reason and returns counts', async () => {

        repo.storage.push(
            makeEscalation('1', 'tenant-1', 'HIGH_FRUSTRATION', DATE_IN_RANGE),
            makeEscalation('2', 'tenant-1', 'HIGH_FRUSTRATION', DATE_IN_RANGE),
            makeEscalation('3', 'tenant-1', 'OUT_OF_FLOW', DATE_IN_RANGE),
        );

        const result = await repo.groupByReason('tenant-1', SINCE);

        expect(result).toHaveLength(2);
        expect(result[0]).toEqual({ reason: 'HIGH_FRUSTRATION', count: 2 });
        expect(result[1]).toEqual({ reason: 'OUT_OF_FLOW', count: 1 });
    });

    it('sorts by count descending (matches Prisma orderBy _count desc)', async () => {

        repo.storage.push(
            makeEscalation('1', 'tenant-1', 'OUT_OF_FLOW', DATE_IN_RANGE),
            makeEscalation('2', 'tenant-1', 'HIGH_FRUSTRATION', DATE_IN_RANGE),
            makeEscalation('3', 'tenant-1', 'HIGH_FRUSTRATION', DATE_IN_RANGE),
        );

        const result = await repo.groupByReason('tenant-1', SINCE);

        expect(result[0].reason).toBe('HIGH_FRUSTRATION');
        expect(result[0].count).toBe(2);
        expect(result[1].reason).toBe('OUT_OF_FLOW');
        expect(result[1].count).toBe(1);
    });

    it('isolates by tenantId', async () => {

        repo.storage.push(makeEscalation('1', 'tenant-2', 'HIGH_FRUSTRATION', DATE_IN_RANGE));

        const result = await repo.groupByReason('tenant-1', SINCE);

        expect(result).toEqual([]);
    });

    it('filters escalations created before since date', async () => {

        repo.storage.push(
            makeEscalation('1', 'tenant-1', 'HIGH_FRUSTRATION', DATE_BEFORE),
            makeEscalation('2', 'tenant-1', 'HIGH_FRUSTRATION', DATE_AFTER),
        );

        const result = await repo.groupByReason('tenant-1', SINCE);

        expect(result).toHaveLength(1);
        expect(result[0]).toEqual({ reason: 'HIGH_FRUSTRATION', count: 1 });
    });

    it('includes escalation created exactly at since boundary', async () => {

        repo.storage.push(makeEscalation('1', 'tenant-1', 'CRITICAL_SITUATION', SINCE));

        const result = await repo.groupByReason('tenant-1', SINCE);

        expect(result).toHaveLength(1);
        expect(result[0]).toEqual({ reason: 'CRITICAL_SITUATION', count: 1 });
    });

    it('handles multiple tenants independently', async () => {

        repo.storage.push(
            makeEscalation('1', 'tenant-1', 'HIGH_FRUSTRATION', DATE_IN_RANGE),
            makeEscalation('2', 'tenant-2', 'OUT_OF_FLOW', DATE_IN_RANGE),
            makeEscalation('3', 'tenant-1', 'OUT_OF_FLOW', DATE_IN_RANGE),
        );

        const t1 = await repo.groupByReason('tenant-1', SINCE);
        const t2 = await repo.groupByReason('tenant-2', SINCE);

        expect(t1).toHaveLength(2);
        expect(t2).toHaveLength(1);
        expect(t2[0].reason).toBe('OUT_OF_FLOW');
    });
});
