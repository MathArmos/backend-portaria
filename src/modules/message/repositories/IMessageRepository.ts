import { Message, CreateMessageDTO } from '../models/Message';

export interface IMessageRepository {
    create(data: CreateMessageDTO): Promise<Message>;
    findById(id: string): Promise<Message | null>;
    findByWamid(wamid: string): Promise<Message | null>;
    findBySessionId(sessionId: string): Promise<Message[]>;
    markAsProcessed(id: string): Promise<Message>;
    findAll(tenantId: string): Promise<Message[]>;
    /**
     * Deletes messages whose retainUntil is in the past.
     * Production contract (Prisma): must only delete messages whose session.status
     * is NOT IN ['ACTIVE', 'ESCALATED', 'AWAITING_FOLLOWUP'] — prevents purging
     * messages from live conversations (LGPD race-window protection).
     * InMemory divergence: does not filter by session.status; acceptable for unit
     * tests that do not exercise the Session × Message integration path.
     */
    deleteExpired(): Promise<number>;
}
