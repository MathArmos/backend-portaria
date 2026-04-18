import { PrismaMessageRepository } from '../repositories/prisma/PrismaMessageRepository';
import { prisma } from '../../../database/prisma';
import MessageService from '../services/MessageService';

const messageRepository = new PrismaMessageRepository(prisma);
const messageService = new MessageService(messageRepository);

export { messageRepository, messageService };
