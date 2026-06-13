import { ISessionRepository } from '../../session/repositories/ISessionRepository';
import { IActionRepository } from '../../action/repositories/IActionRepository';
import { IOccurrenceRepository } from '../../occurrence/repositories/IOccurrenceRepository';
import { IEscalationRepository } from '../../escalation/repositories/IEscalationRepository';
import { MetricsPeriod, MetricsSummaryDTO } from '../models/MetricsDTOs';
import { getPeriodStart } from '../utils/periodHelper';

class MetricsService {

    constructor(
        private sessionRepo: ISessionRepository,
        private actionRepo: IActionRepository,
        private occurrenceRepo: IOccurrenceRepository,
        private escalationRepo: IEscalationRepository,
    ) {}

    async getSummary(tenantId: string, period: MetricsPeriod): Promise<MetricsSummaryDTO> {

        const periodStart = getPeriodStart(period);

        // NOTE: RESOLVED_AGENT and RESOLVED_HUMAN depend on migration M-01.
        // Until M-01 is applied, these counts return 0 — expected, not a bug.
        const [
            agentResolved,
            humanResolved,
            totalInteractions,
            registeredAccesses,
            occurrenceFunnelRaw,
            escalationByReasonRaw,
        ] = await Promise.all([
            this.sessionRepo.countByStatus(tenantId, 'RESOLVED_AGENT', periodStart),
            this.sessionRepo.countByStatus(tenantId, 'RESOLVED_HUMAN', periodStart),
            this.sessionRepo.countTotal(tenantId, periodStart),
            this.actionRepo.countByTypeAndStatus(tenantId, 'REGISTER_ACCESS', 'EXECUTED', periodStart),
            this.occurrenceRepo.groupByStatus(tenantId, ['OPEN', 'IN_PROGRESS']),
            this.escalationRepo.groupByReason(tenantId, periodStart),
        ]);

        const resolvedTotal = agentResolved + humanResolved;

        const resolutionRate = resolvedTotal > 0
            ? Math.round((agentResolved / resolvedTotal) * 100)
            : 0;

        const occurrenceFunnel = occurrenceFunnelRaw.map((item) => ({
            status: item.status as 'OPEN' | 'IN_PROGRESS',
            count: item.count,
        }));

        const escalationTotal = escalationByReasonRaw.reduce((sum, item) => sum + item.count, 0);

        const escalationByReason = escalationByReasonRaw.map((item) => ({
            reason: item.reason as string,
            count: item.count,
            percentage: escalationTotal > 0
                ? Math.round((item.count / escalationTotal) * 100)
                : 0,
        }));

        return {
            period,
            resolutionRate,
            totalInteractions,
            registeredAccesses,
            occurrenceFunnel,
            escalationByReason,
        };
    }
}

export default MetricsService;
