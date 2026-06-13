import InMemoryOccurrenceRepository from '../InMemoryOccurrenceRepository';
import { Occurrence, OccurrenceStatus } from '../../../models/Occurrence';

function makeOccurrence(id: string, tenantId: string, status: OccurrenceStatus): Occurrence {

    return {
        id,
        tenantId,
        condominiumId: 'condo-1',
        residentId: 'resident-1',
        type: 'SOLICITACAO_CONTROLE',
        reason: null,
        metadata: null,
        status,
        createdBy: 'AGENT' as any,
        resolvedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        attachments: [],
    };
}

describe('InMemoryOccurrenceRepository — groupByStatus', () => {

    let repo: InMemoryOccurrenceRepository;

    beforeEach(() => {

        repo = new InMemoryOccurrenceRepository();
    });

    it('returns empty array when storage is empty', async () => {

        const result = await repo.groupByStatus('tenant-1', ['OPEN', 'IN_PROGRESS']);

        expect(result).toEqual([]);
    });

    it('groups occurrences by status and returns counts', async () => {

        repo.storage.push(
            makeOccurrence('1', 'tenant-1', 'OPEN'),
            makeOccurrence('2', 'tenant-1', 'OPEN'),
            makeOccurrence('3', 'tenant-1', 'IN_PROGRESS'),
        );

        const result = await repo.groupByStatus('tenant-1', ['OPEN', 'IN_PROGRESS']);

        expect(result).toHaveLength(2);
        expect(result.find((r) => r.status === 'OPEN')?.count).toBe(2);
        expect(result.find((r) => r.status === 'IN_PROGRESS')?.count).toBe(1);
    });

    it('excludes statuses not in the filter list', async () => {

        repo.storage.push(makeOccurrence('1', 'tenant-1', 'RESOLVED'));

        const result = await repo.groupByStatus('tenant-1', ['OPEN', 'IN_PROGRESS']);

        expect(result).toEqual([]);
    });

    it('isolates by tenantId', async () => {

        repo.storage.push(makeOccurrence('1', 'tenant-2', 'OPEN'));

        const result = await repo.groupByStatus('tenant-1', ['OPEN']);

        expect(result).toEqual([]);
    });

    it('returns results sorted by enum definition order (OPEN before IN_PROGRESS, matching Prisma ASC)', async () => {

        repo.storage.push(
            makeOccurrence('1', 'tenant-1', 'IN_PROGRESS'),
            makeOccurrence('2', 'tenant-1', 'OPEN'),
        );

        const result = await repo.groupByStatus('tenant-1', ['OPEN', 'IN_PROGRESS']);

        expect(result[0].status).toBe('OPEN');
        expect(result[1].status).toBe('IN_PROGRESS');
    });

    it('does not include statuses with zero count', async () => {

        repo.storage.push(makeOccurrence('1', 'tenant-1', 'OPEN'));

        const result = await repo.groupByStatus('tenant-1', ['OPEN', 'IN_PROGRESS']);

        expect(result).toHaveLength(1);
        expect(result[0]).toEqual({ status: 'OPEN', count: 1 });
    });

    it('handles empty statuses filter', async () => {

        repo.storage.push(makeOccurrence('1', 'tenant-1', 'OPEN'));

        const result = await repo.groupByStatus('tenant-1', []);

        expect(result).toEqual([]);
    });
});
