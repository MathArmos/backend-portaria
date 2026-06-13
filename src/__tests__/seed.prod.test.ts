import type { PrismaClient } from '@prisma/client';
import { main } from '../../prisma/seed';

function makeMockPrisma() {
    return {
        tenant: {
            upsert: jest.fn().mockResolvedValue({ id: 'tenant-test-id', name: 'Portaria Exemplo' }),
        },
        operator: {
            upsert: jest.fn().mockResolvedValue({ name: 'Carlos Operador' }),
        },
        condominium: {
            upsert: jest.fn().mockResolvedValue({ id: 'cond-exemplo-001', name: 'Residencial Exemplo' }),
        },
        condominiumRules: {
            upsert: jest.fn().mockResolvedValue({}),
        },
        apartment: {
            upsert: jest.fn().mockResolvedValue({ id: 'apt-exemplo-101', identifier: '101' }),
        },
        resident: {
            upsert: jest.fn().mockResolvedValue({ id: 'res-1', name: 'Matheus Ramos', apartmentId: 'apt-exemplo-101', phone: '554490000001' }),
        },
        frequentVisitor: {
            upsert: jest.fn().mockResolvedValue({}),
        },
        device: {
            upsert: jest.fn().mockResolvedValue({}),
        },
        occurrence: {
            upsert: jest.fn().mockResolvedValue({}),
        },
        $disconnect: jest.fn(),
    };
}

describe('seed prod gate (SEED_ENV=prod)', () => {
    const savedEnv: Record<string, string | undefined> = {};

    beforeEach(() => {
        savedEnv['SEED_ENV'] = process.env.SEED_ENV;
        savedEnv['SEED_OPERATOR_PASSWORD'] = process.env.SEED_OPERATOR_PASSWORD;
    });

    afterEach(() => {
        if (savedEnv['SEED_ENV'] === undefined) {
            delete process.env.SEED_ENV;
        } else {
            process.env.SEED_ENV = savedEnv['SEED_ENV'];
        }
        if (savedEnv['SEED_OPERATOR_PASSWORD'] === undefined) {
            delete process.env.SEED_OPERATOR_PASSWORD;
        } else {
            process.env.SEED_OPERATOR_PASSWORD = savedEnv['SEED_OPERATOR_PASSWORD'];
        }
    });

    it('does not seed dev fixtures when SEED_ENV=prod', async () => {
        process.env.SEED_ENV = 'prod';
        process.env.SEED_OPERATOR_PASSWORD = 'ProdPwd@Safe123!';
        const prisma = makeMockPrisma();

        await main(prisma as unknown as PrismaClient);

        expect(prisma.resident.upsert).not.toHaveBeenCalled();
        expect(prisma.frequentVisitor.upsert).not.toHaveBeenCalled();
        expect(prisma.device.upsert).not.toHaveBeenCalled();
        expect(prisma.occurrence.upsert).not.toHaveBeenCalled();
    });

    it('seeds tenant, operator, and real condominiums in prod mode', async () => {
        process.env.SEED_ENV = 'prod';
        process.env.SEED_OPERATOR_PASSWORD = 'ProdPwd@Safe123!';
        const prisma = makeMockPrisma();

        await main(prisma as unknown as PrismaClient);

        expect(prisma.tenant.upsert).toHaveBeenCalledTimes(1);
        expect(prisma.operator.upsert).toHaveBeenCalledTimes(1);
        expect(prisma.condominium.upsert).toHaveBeenCalledTimes(1);
        expect(prisma.condominiumRules.upsert).toHaveBeenCalledTimes(1);
    });

    it('throws when SEED_OPERATOR_PASSWORD is missing in prod mode', async () => {
        process.env.SEED_ENV = 'prod';
        delete process.env.SEED_OPERATOR_PASSWORD;
        const prisma = makeMockPrisma();

        await expect(main(prisma as unknown as PrismaClient)).rejects.toThrow(
            'Seed prod requires env SEED_OPERATOR_PASSWORD',
        );
    });
});
