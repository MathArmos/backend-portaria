import { PrismaClient } from '@prisma/client';
import { PrismaMessageRepository } from '../PrismaMessageRepository';

function makeRepo() {

    const mockDeleteMany = jest.fn().mockResolvedValue({ count: 0 });

    const prisma = {
        message: { deleteMany: mockDeleteMany },
    } as unknown as PrismaClient;

    const repo = new PrismaMessageRepository(prisma);

    return { repo, mockDeleteMany };
}

describe('PrismaMessageRepository.deleteExpired — session filter', () => {

    it('preserves messages from ACTIVE sessions even if retainUntil < now()', async () => {

        const { repo, mockDeleteMany } = makeRepo();

        await repo.deleteExpired();

        const { where } = mockDeleteMany.mock.calls[0][0];

        expect(where.session.status.notIn).toEqual(
            expect.arrayContaining(['ACTIVE', 'ESCALATED', 'AWAITING_FOLLOWUP']),
        );
    });

    it('purges messages from CLOSED sessions when retainUntil < now()', async () => {

        const { repo, mockDeleteMany } = makeRepo();

        await repo.deleteExpired();

        const { where } = mockDeleteMany.mock.calls[0][0];

        expect(where.session.status.notIn).not.toContain('CLOSED');
        expect(where.retainUntil).toMatchObject({ lt: expect.any(Date) });
    });
});
