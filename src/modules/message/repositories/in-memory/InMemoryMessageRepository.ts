import { Message, CreateMessageDTO } from '../../models/Message';
import { IMessageRepository } from '../IMessageRepository';

export class InMemoryMessageRepository implements IMessageRepository {
    public storage: Message[] = [];

    async create(data: CreateMessageDTO): Promise<Message> {

        const message: Message = {
            id: crypto.randomUUID(),
            ...data,
            processed: false,
            createdAt: new Date(),
        };

        this.storage.push(message);

        return message;
    }

    async findById(id: string): Promise<Message | null> {

        return this.storage.find((item) => item.id === id) ?? null;
    }

    async findByWamid(wamid: string): Promise<Message | null> {

        return this.storage.find((item) => item.wamid === wamid) ?? null;
    }

    async findBySessionId(sessionId: string): Promise<Message[]> {

        return this.storage
            .filter((item) => item.sessionId === sessionId)
            .sort((a, b) => (a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0));
    }

    async markAsProcessed(id: string): Promise<Message> {

        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = { ...this.storage[index], processed: true };

        return this.storage[index];
    }

    async findAll(tenantId: string): Promise<Message[]> {

        return this.storage.filter((item) => item.tenantId === tenantId);
    }

    /** Production-divergent: does not filter by session.status. PrismaMessageRepository does. Acceptable for unit tests. */
    async deleteExpired(): Promise<number> {

        const now = new Date();
        const before = this.storage.length;

        this.storage = this.storage.filter(
            (item) => !item.retainUntil || item.retainUntil > now,
        );

        return before - this.storage.length;
    }
}
