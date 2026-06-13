// UTC offset for America/Sao_Paulo: -3 hours
const SPT_OFFSET_MS = -3 * 60 * 60 * 1000;

export function getPeriodStart(period: 'day' | 'week'): Date {

    if (period === 'week') {
        return new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    }

    // 'day': compute midnight of current day in America/Sao_Paulo, expressed in UTC
    const nowUtc = Date.now();

    // Shift timestamp to local SPT time
    const localMs = nowUtc + SPT_OFFSET_MS;

    // Truncate to midnight in local time
    const localDate = new Date(localMs);
    localDate.setUTCHours(0, 0, 0, 0);

    // Shift back to UTC
    return new Date(localDate.getTime() - SPT_OFFSET_MS);
}
