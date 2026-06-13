import { Message, CreateMessageDTO } from '../models/Message';
import { IMessageRepository } from '../repositories/IMessageRepository';
import { IMessageGateway } from '../../../shared/contracts/IMessageGateway';
import { config } from '../../../lib/config';

class MessageService implements IMessageGateway {

    constructor(private repository: IMessageRepository) {}

    async create(data: CreateMessageDTO): Promise<Message> {

        const duplicate = await this.repository.findByWamid(data.wamid);

        if (duplicate) {
            throw new Error('Message with this wamid already exists.');
        }

        const days = config.lgpdRetentionDaysMessages;
        const retainUntil = new Date(Date.now() + days * 86400 * 1000);

        return this.repository.create({ ...data, retainUntil });
    }

    async findById(id: string): Promise<Message> {

        const message = await this.repository.findById(id);

        if (!message) {
            throw new Error('Message not found.');
        }

        return message;
    }

    async findByWamid(wamid: string): Promise<Message | null> {

        return this.repository.findByWamid(wamid);
    }

    async findBySessionId(sessionId: string): Promise<Message[]> {

        return this.repository.findBySessionId(sessionId);
    }

    async markAsProcessed(id: string): Promise<Message> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error('Message not found.');
        }

        return this.repository.markAsProcessed(id);
    }

    async findAll(tenantId: string): Promise<Message[]> {

        return this.repository.findAll(tenantId);
    }
}

export default MessageService;
