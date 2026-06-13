import MetricsService from '../MetricsService';
import { ISessionRepository } from '../../../session/repositories/ISessionRepository';
import { IActionRepository } from '../../../action/repositories/IActionRepository';
import { IOccurrenceRepository } from '../../../occurrence/repositories/IOccurrenceRepository';
import { IEscalationRepository } from '../../../escalation/repositories/IEscalationRepository';
import { OccurrenceStatus } from '../../../occurrence/models/Occurrence';
import { EscalationReason } from '../../../escalation/models/Escalation';

// ─── Mock helpers ─────────────────────────────────────────────────────────────

function makeSessionRepo(overrides?: {
    countByStatus?: (tenantId: string, status: string, since: Date) => Promise<number>;
    countTotal?: number;
}): ISessionRepository {
    return {
        create: jest.fn(),
        findById: jest.fn(),
        findActiveByPhone: jest.fn(),
        findOpenByPhone: jest.fn(),
        findByStatus: jest.fn(),
        updateStatus: jest.fn(),
        updateLastWamid: jest.fn(),
        close: jest.fn(),
        findAll: jest.fn(),
        countByStatus: overrides?.countByStatus
            ? jest.fn().mockImplementation(overrides.countByStatus)
            : jest.fn().mockResolvedValue(0),
        countTotal: jest.fn().mockResolvedValue(overrides?.countTotal ?? 0),
    } as unknown as ISessionRepository;
}

function makeActionRepo(count = 0): IActionRepository {
    return {
        create: jest.fn(),
        findById: jest.fn(),
        findBySessionId: jest.fn(),
        findAll: jest.fn(),
        markAsExecuted: jest.fn(),
        markAsFailed: jest.fn(),
        countByTypeAndStatus: jest.fn().mockResolvedValue(count),
    } as unknown as IActionRepository;
}

function makeOccurrenceRepo(
    groups: Array<{ status: OccurrenceStatus; count: number }> = [],
): IOccurrenceRepository {
    return {
        create: jest.fn(),
        findById: jest.fn(),
        findAll: jest.fn(),
        findByResidentId: jest.fn(),
        findByCondominiumId: jest.fn(),
        findByType: jest.fn(),
        findOpenByResident: jest.fn(),
        update: jest.fn(),
        createAttachment: jest.fn(),
        findAttachmentsByOccurrenceId: jest.fn(),
        groupByStatus: jest.fn().mockResolvedValue(groups),
    } as unknown as IOccurrenceRepository;
}

function makeEscalationRepo(
    groups: Array<{ reason: EscalationReason; count: number }> = [],
): IEscalationRepository {
    return {
        create: jest.fn(),
        update: jest.fn(),
        findById: jest.fn(),
        findAll: jest.fn(),
        findByStatus: jest.fn(),
        findBySessionId: jest.fn(),
        findByResidentId: jest.fn(),
        createReview: jest.fn(),
        findReviewByEscalationId: jest.fn(),
        groupByReason: jest.fn().mockResolvedValue(groups),
    } as unknown as IEscalationRepository;
}

function makeService(overrides?: {
    sessionCountByStatus?: (tenantId: string, status: string, since: Date) => Promise<number>;
    sessionCountTotal?: number;
    actionCount?: number;
    occurrenceGroups?: Array<{ status: OccurrenceStatus; count: number }>;
    escalationGroups?: Array<{ reason: EscalationReason; count: number }>;
}): MetricsService {
    return new MetricsService(
        makeSessionRepo({ countByStatus: overrides?.sessionCountByStatus, countTotal: overrides?.sessionCountTotal }),
        makeActionRepo(overrides?.actionCount),
        makeOccurrenceRepo(overrides?.occurrenceGroups),
        makeEscalationRepo(overrides?.escalationGroups),
    );
}

// ─── Tests ────────────────────────────────────────────────────────────────────

const TENANT = 'tenant-test';

describe('MetricsService.getSummary', () => {

    it('resolutionRate is 0 when no sessions are resolved', async () => {

        const service = makeService();

        const result = await service.getSummary(TENANT, 'week');

        expect(result.resolutionRate).toBe(0);
        expect(result.totalInteractions).toBe(0);
    });

    it('resolutionRate is 100 when all resolved sessions are agent-resolved', async () => {

        const service = makeService({
            sessionCountByStatus: (_tenantId, status) =>
                Promise.resolve(status === 'RESOLVED_AGENT' ? 5 : 0),
        });

        const result = await service.getSummary(TENANT, 'week');

        expect(result.resolutionRate).toBe(100);
    });

    it('resolutionRate rounds correctly for mixed resolution (1 agent + 3 human = 25%)', async () => {

        const service = makeService({
            sessionCountByStatus: (_tenantId, status) =>
                Promise.resolve(status === 'RESOLVED_AGENT' ? 1 : 3),
        });

        const result = await service.getSummary(TENANT, 'week');

        expect(result.resolutionRate).toBe(25);
    });

    it('totalInteractions reflects sessionRepo.countTotal', async () => {

        const service = makeService({ sessionCountTotal: 42 });

        const result = await service.getSummary(TENANT, 'week');

        expect(result.totalInteractions).toBe(42);
    });

    it('registeredAccesses reflects actionRepo.countByTypeAndStatus', async () => {

        const service = makeService({ actionCount: 7 });

        const result = await service.getSummary(TENANT, 'week');

        expect(result.registeredAccesses).toBe(7);
    });

    it('occurrenceFunnel is empty when no open occurrences exist', async () => {

        const service = makeService({ occurrenceGroups: [] });

        const result = await service.getSummary(TENANT, 'week');

        expect(result.occurrenceFunnel).toEqual([]);
    });

    it('occurrenceFunnel reflects groupByStatus output in order', async () => {

        const service = makeService({
            occurrenceGroups: [
                { status: 'OPEN', count: 2 },
                { status: 'IN_PROGRESS', count: 1 },
            ],
        });

        const result = await service.getSummary(TENANT, 'week');

        expect(result.occurrenceFunnel).toEqual([
            { status: 'OPEN', count: 2 },
            { status: 'IN_PROGRESS', count: 1 },
        ]);
    });

    it('escalationByReason is empty when no escalations exist', async () => {

        const service = makeService({ escalationGroups: [] });

        const result = await service.getSummary(TENANT, 'week');

        expect(result.escalationByReason).toEqual([]);
    });

    it('escalation percentages are calculated correctly (single reason = 100%)', async () => {

        const service = makeService({
            escalationGroups: [{ reason: 'HIGH_FRUSTRATION', count: 3 }],
        });

        const result = await service.getSummary(TENANT, 'week');

        expect(result.escalationByReason).toEqual([
            { reason: 'HIGH_FRUSTRATION', count: 3, percentage: 100 },
        ]);
    });

    it('escalation percentages rounded correctly for multiple reasons', async () => {

        const service = makeService({
            escalationGroups: [
                { reason: 'HIGH_FRUSTRATION', count: 3 },
                { reason: 'OUT_OF_FLOW', count: 1 },
            ],
        });

        const result = await service.getSummary(TENANT, 'week');

        expect(result.escalationByReason[0]).toMatchObject({ reason: 'HIGH_FRUSTRATION', count: 3, percentage: 75 });
        expect(result.escalationByReason[1]).toMatchObject({ reason: 'OUT_OF_FLOW', count: 1, percentage: 25 });
    });

    it('passes tenantId to all repos', async () => {

        const sessionRepo = makeSessionRepo();
        const actionRepo = makeActionRepo();
        const occurrenceRepo = makeOccurrenceRepo();
        const escalationRepo = makeEscalationRepo();

        const service = new MetricsService(sessionRepo, actionRepo, occurrenceRepo, escalationRepo);

        await service.getSummary('my-tenant', 'week');

        expect(sessionRepo.countByStatus).toHaveBeenCalledWith('my-tenant', expect.any(String), expect.any(Date));
        expect(sessionRepo.countTotal).toHaveBeenCalledWith('my-tenant', expect.any(Date));
        expect(actionRepo.countByTypeAndStatus).toHaveBeenCalledWith('my-tenant', expect.any(String), expect.any(String), expect.any(Date));
        expect(occurrenceRepo.groupByStatus).toHaveBeenCalledWith('my-tenant', expect.any(Array));
        expect(escalationRepo.groupByReason).toHaveBeenCalledWith('my-tenant', expect.any(Date));
    });

    it('works for period "day" as well as "week"', async () => {

        const service = makeService({
            sessionCountTotal: 5,
            actionCount: 2,
            occurrenceGroups: [{ status: 'OPEN', count: 1 }],
        });

        const resultWeek = await service.getSummary(TENANT, 'week');
        const resultDay = await service.getSummary(TENANT, 'day');

        expect(resultWeek.period).toBe('week');
        expect(resultDay.period).toBe('day');
        expect(resultWeek.totalInteractions).toBe(5);
        expect(resultDay.totalInteractions).toBe(5);
    });
});
