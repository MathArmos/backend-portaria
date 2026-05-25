import { Session, CreateSessionRepositoryDTO, SessionStatus } from '../../models/Session';
import { ISessionRepository } from '../ISessionRepository';

export class InMemorySessionRepository implements ISessionRepository {
    public storage: Session[] = [];

    async create(data: CreateSessionRepositoryDTO): Promise<Session> {

        const now = new Date();

        const session: Session = {
            id: crypto.randomUUID(),
            tenantId: data.tenantId,
            residentId: data.residentId ?? null,
            phone: data.phone,
            status: data.status,
            lastWamid: null,
            startedAt: now,
            closedAt: null,
            updatedAt: now,
        };

        this.storage.push(session);

        return session;
    }

    async findById(id: string, tenantId: string): Promise<Session | null> {

        return this.storage.find((item) => item.id === id && item.tenantId === tenantId) ?? null;
    }

    async findByStatus(tenantId: string, status: SessionStatus): Promise<Session[]> {

        return this.storage.filter((item) => item.tenantId === tenantId && item.status === status);
    }

    async findActiveByPhone(tenantId: string, phone: string): Promise<Session | null> {

        return (
            this.storage.find(
                (item) => item.tenantId === tenantId && item.phone === phone && item.status === 'ACTIVE',
            ) ?? null
        );
    }

    async findOpenByPhone(tenantId: string, phone: string): Promise<Session | null> {

        return (
            this.storage.find(
                (item) => item.tenantId === tenantId && item.phone === phone && item.status !== 'CLOSED',
            ) ?? null
        );
    }

    async updateStatus(id: string, tenantId: string, status: SessionStatus): Promise<Session> {

        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = { ...this.storage[index], status, updatedAt: new Date() };

        return this.storage[index];
    }

    async updateLastWamid(id: string, tenantId: string, wamid: string): Promise<Session> {

        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = { ...this.storage[index], lastWamid: wamid, updatedAt: new Date() };

        return this.storage[index];
    }

    async close(id: string, tenantId: string, closedAt: Date): Promise<Session> {

        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = {
            ...this.storage[index],
            status: 'CLOSED',
            closedAt,
            updatedAt: new Date(),
        };

        return this.storage[index];
    }

    async findAll(tenantId: string): Promise<Session[]> {

        return this.storage.filter((item) => item.tenantId === tenantId);
    }

    async countByStatus(tenantId: string, status: string, since: Date): Promise<number> {

        return this.storage.filter(
            (item) => item.tenantId === tenantId && (item.status as string) === status && item.startedAt >= since,
        ).length;
    }

    async countTotal(tenantId: string, since: Date): Promise<number> {

        return this.storage.filter(
            (item) => item.tenantId === tenantId && item.startedAt >= since,
        ).length;
    }
}
