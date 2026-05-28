// lib/ may read prisma for cross-cutting concerns; module services may not.
import { prisma } from '../database/prisma';

export async function tokenVersionLookup(payload: {
    role: string;
    operatorId?: string;
    tenantId: string;
}): Promise<number | null> {

    if (payload.role === 'operator' || payload.role === 'quality') {

        if (!payload.operatorId) return null;

        const op = await prisma.operator.findUnique({
            where: { id: payload.operatorId },
            select: { tokenVersion: true, tenantId: true, active: true },
        });

        if (!op || op.tenantId !== payload.tenantId || !op.active) return null;

        return op.tokenVersion ?? 0;
    }

    if (payload.role === 'tenant') {

        const t = await prisma.tenant.findUnique({
            where: { id: payload.tenantId },
            select: { tokenVersion: true, active: true },
        });

        if (!t || !t.active) return null;

        return t.tokenVersion ?? 0;
    }

    return null;
}
