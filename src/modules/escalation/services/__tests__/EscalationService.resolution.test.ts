import EscalationService from '../EscalationService';
import InMemoryEscalationRepository from '../../repositories/in-memory/InMemoryEscalationRepository';
import type { ISessionGateway } from '../../../../shared/contracts/ISessionGateway';
import type { IReviewScheduler } from '../../../../shared/contracts/IReviewScheduler';
import type { Session } from '../../../session/models/Session';
import type { CreateEscalationDTO } from '../../models/Escalation';

jest.mock('../../../../lib/logger', () => ({
    __esModule: true,
    default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const BASE_DTO: CreateEscalationDTO = {
    tenantId: 'tenant-a',
    sessionId: 'session-1',
    residentId: 'resident-1',
    reason: 'OUT_OF_FLOW',
    contextSummary: 'Test escalation',
};

const ESCALATED_SESSION: Session = {
    id: 'session-1',
    tenantId: 'tenant-a',
    residentId: 'resident-1',
    phone: '+5511999999999',
    status: 'ESCALATED',
    lastWamid: null,
    startedAt: new Date(),
    closedAt: null,
    updatedAt: new Date(),
};

const noopValidator = { assertReferences: jest.fn().mockResolvedValue(undefined) };

function makeSessionGateway(session: Session | null): jest.Mocked<ISessionGateway> {
    return {
        findById: jest.fn().mockImplementation(async (id: string) => {
            if (!session || session.id !== id) throw new Error('Session not found.');
            return session;
        }),
        findOpenByPhone: jest.fn(),
        create: jest.fn(),
        updateStatus: jest.fn().mockResolvedValue({ ...session, status: 'CLOSED' }),
    };
}

function makeScheduler(): jest.Mocked<IReviewScheduler> {
    return { schedule: jest.fn().mockResolvedValue(undefined) };
}

function makeService(sessionGateway: ISessionGateway, reviewScheduler: IReviewScheduler) {
    const repo = new InMemoryEscalationRepository();
    const service = new EscalationService(repo, noopValidator as any, sessionGateway, reviewScheduler);
    return { service, repo };
}

describe('EscalationService.resolution', () => {

    describe('resolve', () => {

        it('1. enqueues review once and closes ESCALATED session', async () => {

            const sessionGateway = makeSessionGateway(ESCALATED_SESSION);
            const scheduler = makeScheduler();
            const { service } = makeService(sessionGateway, scheduler);

            const escalation = await service.create(BASE_DTO);
            await service.resolve(escalation.id, 'tenant-a');

            expect(sessionGateway.updateStatus).toHaveBeenCalledWith('session-1', 'tenant-a', 'CLOSED');
            expect(scheduler.schedule).toHaveBeenCalledTimes(1);
            expect(scheduler.schedule).toHaveBeenCalledWith(
                { phone: '+5511999999999', tenantId: 'tenant-a', sessionId: 'session-1', escalationId: escalation.id },
                expect.any(Number),
            );
        });

        it('2. throws on already-RESOLVED escalation and enqueues nothing', async () => {

            const sessionGateway = makeSessionGateway(ESCALATED_SESSION);
            const scheduler = makeScheduler();
            const { service } = makeService(sessionGateway, scheduler);

            const escalation = await service.create(BASE_DTO);
            await service.resolve(escalation.id, 'tenant-a');
            scheduler.schedule.mockClear();

            await expect(
                service.resolve(escalation.id, 'tenant-a'),
            ).rejects.toThrow('RESOLVED or EXPIRED escalations cannot be resolved again');

            expect(scheduler.schedule).not.toHaveBeenCalled();
        });

        it('3. resolves escalation and skips enqueue when session not found', async () => {

            const sessionGateway = makeSessionGateway(null);
            const scheduler = makeScheduler();
            const { service } = makeService(sessionGateway, scheduler);

            const escalation = await service.create(BASE_DTO);
            const result = await service.resolve(escalation.id, 'tenant-a');

            expect(result.status).toBe('RESOLVED');
            expect(scheduler.schedule).not.toHaveBeenCalled();
        });

        it('4. leaves non-ESCALATED session unchanged (no updateStatus call)', async () => {

            const activeSession: Session = { ...ESCALATED_SESSION, status: 'ACTIVE' };
            const sessionGateway = makeSessionGateway(activeSession);
            const scheduler = makeScheduler();
            const { service } = makeService(sessionGateway, scheduler);

            const escalation = await service.create(BASE_DTO);
            await service.resolve(escalation.id, 'tenant-a');

            expect(sessionGateway.updateStatus).not.toHaveBeenCalled();
            expect(scheduler.schedule).toHaveBeenCalledTimes(1);
        });
    });

    describe('expire', () => {

        it('5. closes ESCALATED session and does not enqueue review', async () => {

            const sessionGateway = makeSessionGateway(ESCALATED_SESSION);
            const scheduler = makeScheduler();
            const { service } = makeService(sessionGateway, scheduler);

            const escalation = await service.create(BASE_DTO);
            const result = await service.expire(escalation.id, 'tenant-a');

            expect(result.status).toBe('EXPIRED');
            expect(sessionGateway.updateStatus).toHaveBeenCalledWith('session-1', 'tenant-a', 'CLOSED');
            expect(scheduler.schedule).not.toHaveBeenCalled();
        });

        it('6. leaves non-ESCALATED session unchanged on expire', async () => {

            const activeSession: Session = { ...ESCALATED_SESSION, status: 'ACTIVE' };
            const sessionGateway = makeSessionGateway(activeSession);
            const scheduler = makeScheduler();
            const { service } = makeService(sessionGateway, scheduler);

            const escalation = await service.create(BASE_DTO);
            await service.expire(escalation.id, 'tenant-a');

            expect(sessionGateway.updateStatus).not.toHaveBeenCalled();
            expect(scheduler.schedule).not.toHaveBeenCalled();
        });
    });
});
