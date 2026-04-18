import { Message, CreateMessageDTO } from '../models/Message';

export interface IMessageRepository {
    create(data: CreateMessageDTO): Promise<Message>;
    findById(id: string): Promise<Message | null>;
    findByWamid(wamid: string): Promise<Message | null>;
    findBySessionId(sessionId: string): Promise<Message[]>;
    markAsProcessed(id: string): Promise<Message>;
    findAll(tenantId: string): Promise<Message[]>;
    deleteExpired(): Promise<number>;
}
