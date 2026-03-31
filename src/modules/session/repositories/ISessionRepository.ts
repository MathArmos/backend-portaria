import { Session, CreateSessionDTO, SessionStatus } from '../models/Session';

export interface ISessionRepository {
    create(data: CreateSessionDTO): Promise<Session>;
    findById(id: string): Promise<Session | null>;
    findActiveByPhone(tenantId: string, phone: string): Promise<Session | null>;
    updateStatus(id: string, status: SessionStatus): Promise<Session>;
    updateLastWamid(id: string, wamid: string): Promise<Session>;
    close(id: string): Promise<Session>;
    findAll(tenantId: string): Promise<Session[]>;
}
