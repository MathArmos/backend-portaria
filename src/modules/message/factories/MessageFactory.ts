import { InMemoryMessageRepository } from '../repositories/in-memory/InMemoryMessageRepository';
import MessageService from '../services/MessageService';

const messageRepository = new InMemoryMessageRepository();
const messageService = new MessageService(messageRepository);

export { messageService };
