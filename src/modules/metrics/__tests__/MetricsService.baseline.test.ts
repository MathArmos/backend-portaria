/**
 * Baseline validation: MetricsService.getSummary must produce output identical
 * to the pre-refactor snapshot captured in metrics-baseline.json.
 *
 * Repos are mocked to return data equivalent to the seeded database state
 * (0 sessions, 0 actions, 0 escalations; occurrences OPEN=2, IN_PROGRESS=1).
 * If this test fails, the refactor changed metric computation — fix before merging.
 */

import MetricsService from '../services/MetricsService';
import { ISessionRepository } from '../../session/repositories/ISessionRepository';
import { IActionRepository } from '../../action/repositories/IActionRepository';
import { IOccurrenceRepository } from '../../occurrence/repositories/IOccurrenceRepository';
import { IEscalationRepository } from '../../escalation/repositories/IEscalationRepository';
import { MetricsSummaryDTO } from '../models/MetricsDTOs';
import * as baselineRaw from './fixtures/metrics-baseline.json';

const baseline = baselineRaw as unknown as Record<string, MetricsSummaryDTO & { _metadata?: unknown }>;

// ─── Seed-equivalent mocks ────────────────────────────────────────────────────
// Matches the state recorded in metrics-baseline.json:
//   - sessions: 0 (no RESOLVED_AGENT, no RESOLVED_HUMAN, no total interactions in seed)
//   - actions:  0 (no REGISTER_ACCESS/EXECUTED in seed)
//   - escalations: [] (no escalations in seed)
//   - occurrences: OPEN=2, IN_PROGRESS=1 (occ-001, occ-003, occ-004 from seed)

const sessionRepo: ISessionRepository = {
    create: jest.fn(),
    findById: jest.fn(),
    findActiveByPhone: jest.fn(),
    findOpenByPhone: jest.fn(),
    findByStatus: jest.fn(),
    updateStatus: jest.fn(),
    updateLastWamid: jest.fn(),
    close: jest.fn(),
    findAll: jest.fn(),
    countByStatus: jest.fn().mockResolvedValue(0),
    countTotal: jest.fn().mockResolvedValue(0),
} as unknown as ISessionRepository;

const actionRepo: IActionRepository = {
    create: jest.fn(),
    findById: jest.fn(),
    findBySessionId: jest.fn(),
    findAll: jest.fn(),
    markAsExecuted: jest.fn(),
    markAsFailed: jest.fn(),
    countByTypeAndStatus: jest.fn().mockResolvedValue(0),
} as unknown as IActionRepository;

const occurrenceRepo: IOccurrenceRepository = {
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
    groupByStatus: jest.fn().mockResolvedValue([
        { status: 'OPEN', count: 2 },
        { status: 'IN_PROGRESS', count: 1 },
    ]),
} as unknown as IOccurrenceRepository;

const escalationRepo: IEscalationRepository = {
    create: jest.fn(),
    update: jest.fn(),
    findById: jest.fn(),
    findAll: jest.fn(),
    findByStatus: jest.fn(),
    findBySessionId: jest.fn(),
    findByResidentId: jest.fn(),
    createReview: jest.fn(),
    findReviewByEscalationId: jest.fn(),
    groupByReason: jest.fn().mockResolvedValue([]),
} as unknown as IEscalationRepository;

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('MetricsService baseline validation', () => {

    let service: MetricsService;

    beforeEach(() => {

        service = new MetricsService(sessionRepo, actionRepo, occurrenceRepo, escalationRepo);
    });

    it('getSummary("week") matches pre-refactor baseline', async () => {

        const result = await service.getSummary('any-tenant', 'week');

        const { _metadata: _m, ...expected } = baseline['week'] as any;

        expect(result).toEqual(expected);
    });

    it('getSummary("day") matches pre-refactor baseline', async () => {

        const result = await service.getSummary('any-tenant', 'day');

        const { _metadata: _m, ...expected } = baseline['day'] as any;

        expect(result).toEqual(expected);
    });
});
