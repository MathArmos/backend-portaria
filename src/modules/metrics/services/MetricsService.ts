import { PrismaClient } from '@prisma/client';
import { MetricsPeriod, MetricsSummaryDTO } from '../models/MetricsDTOs';
import { getPeriodStart } from '../utils/periodHelper';

class MetricsService {

    constructor(private prisma: PrismaClient) {}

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
            this.prisma.session.count({
                where: { tenantId, status: 'RESOLVED_AGENT' as any, startedAt: { gte: periodStart } },
            }),
            this.prisma.session.count({
                where: { tenantId, status: 'RESOLVED_HUMAN' as any, startedAt: { gte: periodStart } },
            }),
            this.prisma.session.count({
                where: { tenantId, startedAt: { gte: periodStart } },
            }),
            this.prisma.action.count({
                where: { tenantId, type: 'REGISTER_ACCESS', status: 'EXECUTED', executedAt: { gte: periodStart } },
            }),
            this.prisma.occurrence.groupBy({
                by: ['status'],
                where: { tenantId, status: { in: ['OPEN', 'IN_PROGRESS'] } },
                _count: { status: true },
                orderBy: { status: 'asc' },
            }),
            this.prisma.escalation.groupBy({
                by: ['reason'],
                where: { tenantId, createdAt: { gte: periodStart } },
                _count: { reason: true },
                orderBy: { _count: { reason: 'desc' } },
            }),
        ]);

        const resolvedTotal = agentResolved + humanResolved;

        const resolutionRate = resolvedTotal > 0
            ? Math.round((agentResolved / resolvedTotal) * 100)
            : 0;

        const occurrenceFunnel = occurrenceFunnelRaw.map((item) => ({
            status: item.status as 'OPEN' | 'IN_PROGRESS',
            count: item._count.status,
        }));

        const escalationTotal = escalationByReasonRaw.reduce((sum, item) => sum + item._count.reason, 0);

        const escalationByReason = escalationByReasonRaw.map((item) => ({
            reason: item.reason as string,
            count: item._count.reason,
            percentage: escalationTotal > 0
                ? Math.round((item._count.reason / escalationTotal) * 100)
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
