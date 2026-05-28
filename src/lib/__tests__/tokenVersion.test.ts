import { tokenVersionLookup } from '../tokenVersion';

jest.mock('../../database/prisma', () => ({
    prisma: {
        operator: { findUnique: jest.fn() },
        tenant:   { findUnique: jest.fn() },
    },
}));

import { prisma } from '../../database/prisma';

const mockOperatorFind = prisma.operator.findUnique as jest.Mock;
const mockTenantFind   = prisma.tenant.findUnique   as jest.Mock;

beforeEach(() => {
    mockOperatorFind.mockReset();
    mockTenantFind.mockReset();
});

describe('tokenVersionLookup', () => {

    it('returns tokenVersion for an active operator matching tenantId', async () => {
        mockOperatorFind.mockResolvedValue({ tokenVersion: 3, tenantId: 'tenant-a', active: true });
        const result = await tokenVersionLookup({ role: 'operator', operatorId: 'op-1', tenantId: 'tenant-a' });
        expect(result).toBe(3);
    });

    it('returns tokenVersion for an active tenant', async () => {
        mockTenantFind.mockResolvedValue({ tokenVersion: 1, active: true });
        const result = await tokenVersionLookup({ role: 'tenant', tenantId: 'tenant-a' });
        expect(result).toBe(1);
    });

    it('returns null when operator tenantId mismatches payload tenantId', async () => {
        mockOperatorFind.mockResolvedValue({ tokenVersion: 0, tenantId: 'tenant-b', active: true });
        const result = await tokenVersionLookup({ role: 'operator', operatorId: 'op-1', tenantId: 'tenant-a' });
        expect(result).toBeNull();
    });

    it('returns null when operator is inactive', async () => {
        mockOperatorFind.mockResolvedValue({ tokenVersion: 0, tenantId: 'tenant-a', active: false });
        const result = await tokenVersionLookup({ role: 'operator', operatorId: 'op-1', tenantId: 'tenant-a' });
        expect(result).toBeNull();
    });

    it('returns null when operator is not found', async () => {
        mockOperatorFind.mockResolvedValue(null);
        const result = await tokenVersionLookup({ role: 'operator', operatorId: 'op-1', tenantId: 'tenant-a' });
        expect(result).toBeNull();
    });

    it('returns null for unknown role', async () => {
        const result = await tokenVersionLookup({ role: 'super_admin', tenantId: 'tenant-a' });
        expect(result).toBeNull();
    });

    it('returns 0 as default when tokenVersion is null/undefined (operator)', async () => {
        mockOperatorFind.mockResolvedValue({ tokenVersion: null, tenantId: 'tenant-a', active: true });
        const result = await tokenVersionLookup({ role: 'quality', operatorId: 'op-1', tenantId: 'tenant-a' });
        expect(result).toBe(0);
    });
});
