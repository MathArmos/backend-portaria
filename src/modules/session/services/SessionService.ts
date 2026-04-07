import { Session, CreateSessionDTO, CreateSessionRepositoryDTO, SessionStatus } from '../models/Session';
import { ISessionRepository } from '../repositories/ISessionRepository';

class SessionService {

    constructor(private repository: ISessionRepository) {}

    async create(data: CreateSessionDTO): Promise<Session> {

        const existing = await this.repository.findActiveByPhone(data.tenantId, data.phone);

        if (existing) {
            throw new Error('Active session already exists for this phone.');
        }

        const repositoryDTO: CreateSessionRepositoryDTO = { ...data, status: 'ACTIVE' };

        return this.repository.create(repositoryDTO);
    }

    async findById(id: string, tenantId: string): Promise<Session> {

        const session = await this.repository.findById(id, tenantId);

        if (!session) {
            throw new Error('Session not found.');
        }

        return session;
    }

    async findActiveByPhone(tenantId: string, phone: string): Promise<Session | null> {

        return this.repository.findActiveByPhone(tenantId, phone);
    }

    async findOpenByPhone(tenantId: string, phone: string): Promise<Session | null> {

        return this.repository.findOpenByPhone(tenantId, phone);
    }

    async findByStatus(tenantId: string, status: SessionStatus): Promise<Session[]> {

        return this.repository.findByStatus(tenantId, status);
    }

    async updateStatus(id: string, tenantId: string, status: SessionStatus): Promise<Session> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Session not found.');
        }

        return this.repository.updateStatus(id, status);
    }

    async updateLastWamid(id: string, tenantId: string, wamid: string): Promise<Session> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Session not found.');
        }

        return this.repository.updateLastWamid(id, wamid);
    }

    async close(id: string, tenantId: string): Promise<Session> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Session not found.');
        }

        return this.repository.close(id, new Date());
    }

    async findAll(tenantId: string): Promise<Session[]> {

        return this.repository.findAll(tenantId);
    }
}

export default SessionService;
