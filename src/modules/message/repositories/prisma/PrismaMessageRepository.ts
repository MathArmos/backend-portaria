import { PrismaClient } from '@prisma/client';
import { Message, CreateMessageDTO } from '../../models/Message';
import { IMessageRepository } from '../IMessageRepository';

export class PrismaMessageRepository implements IMessageRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateMessageDTO): Promise<Message> {

        return this.prisma.message.create({ data }) as unknown as Message;
    }

    async findById(id: string): Promise<Message | null> {

        return this.prisma.message.findUnique({ where: { id } }) as unknown as Message | null;
    }

    async findByWamid(wamid: string): Promise<Message | null> {

        return this.prisma.message.findUnique({ where: { wamid } }) as unknown as Message | null;
    }

    async findBySessionId(sessionId: string): Promise<Message[]> {

        return this.prisma.message.findMany({
            where: { sessionId },
            orderBy: { timestamp: 'asc' },
        }) as unknown as Message[];
    }

    async markAsProcessed(id: string): Promise<Message> {

        return this.prisma.message.update({
            where: { id },
            data: { processed: true },
        }) as unknown as Message;
    }

    async findAll(tenantId: string): Promise<Message[]> {

        return this.prisma.message.findMany({ where: { tenantId } }) as unknown as Message[];
    }

    async deleteExpired(): Promise<number> {

        const result = await this.prisma.message.deleteMany({
            where: {
                retainUntil: { lt: new Date() },
                session: {
                    status: { notIn: ['ACTIVE', 'ESCALATED', 'AWAITING_FOLLOWUP'] },
                },
            },
        });

        return result.count;
    }
}
