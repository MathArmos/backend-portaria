import { Session, CreateSessionRepositoryDTO, SessionStatus } from '../models/Session';

export interface ISessionRepository {
    create(data: CreateSessionRepositoryDTO): Promise<Session>;
    findById(id: string, tenantId: string): Promise<Session | null>;
    findActiveByPhone(tenantId: string, phone: string): Promise<Session | null>;
    findOpenByPhone(tenantId: string, phone: string): Promise<Session | null>;
    findByStatus(tenantId: string, status: SessionStatus): Promise<Session[]>;
    updateStatus(id: string, tenantId: string, status: SessionStatus): Promise<Session>;
    updateLastWamid(id: string, tenantId: string, wamid: string): Promise<Session>;
    close(id: string, tenantId: string, closedAt: Date): Promise<Session>;
    findAll(tenantId: string): Promise<Session[]>;
    // status typed as string to accommodate RESOLVED_AGENT/RESOLVED_HUMAN pending migration M-01
    countByStatus(tenantId: string, status: string, since: Date): Promise<number>;
    countTotal(tenantId: string, since: Date): Promise<number>;
}
