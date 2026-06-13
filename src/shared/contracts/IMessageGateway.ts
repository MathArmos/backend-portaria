import type { Message, CreateMessageDTO } from '../../modules/message/models/Message';

export interface IMessageGateway {
  create(data: CreateMessageDTO): Promise<Message>;
  findBySessionId(sessionId: string): Promise<Message[]>;
}
