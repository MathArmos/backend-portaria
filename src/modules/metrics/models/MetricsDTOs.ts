export type MetricsPeriod = 'day' | 'week';

export interface OccurrenceFunnelItem {
    status: 'OPEN' | 'IN_PROGRESS';
    count: number;
}

export interface EscalationByReasonItem {
    reason: string;
    count: number;
    percentage: number;
}

export interface MetricsSummaryDTO {
    period: MetricsPeriod;
    resolutionRate: number;
    totalInteractions: number;
    registeredAccesses: number;
    occurrenceFunnel: OccurrenceFunnelItem[];
    escalationByReason: EscalationByReasonItem[];
}
