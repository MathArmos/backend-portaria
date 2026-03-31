import { Session, CreateSessionDTO, SessionStatus } from '../models/Session';
import { ISessionRepository } from '../repositories/ISessionRepository';

class SessionService {

    constructor(private repository: ISessionRepository) {}

    async create(data: CreateSessionDTO): Promise<Session> {

        const existing = await this.repository.findActiveByPhone(data.tenantId, data.phone);

        if (existing) {
            throw new Error('Active session already exists for this phone.');
        }

        return this.repository.create(data);
    }

    async findById(id: string): Promise<Session> {

        const session = await this.repository.findById(id);

        if (!session) {
            throw new Error('Session not found.');
        }

        return session;
    }

    async findActiveByPhone(tenantId: string, phone: string): Promise<Session | null> {

        return this.repository.findActiveByPhone(tenantId, phone);
    }

    async updateStatus(id: string, status: SessionStatus): Promise<Session> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error('Session not found.');
        }

        return this.repository.updateStatus(id, status);
    }

    async updateLastWamid(id: string, wamid: string): Promise<Session> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error('Session not found.');
        }

        return this.repository.updateLastWamid(id, wamid);
    }

    async close(id: string): Promise<Session> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error('Session not found.');
        }

        return this.repository.close(id);
    }

    async findAll(tenantId: string): Promise<Session[]> {

        return this.repository.findAll(tenantId);
    }
}

export default SessionService;
