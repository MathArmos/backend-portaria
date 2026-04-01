export type MessageRole = 'USER' | 'ASSISTANT' | 'SYSTEM';

export interface Message {
    id: string;
    tenantId: string;
    sessionId: string;
    wamid: string;
    role: MessageRole;
    content: string;
    timestamp: bigint;
    processed: boolean;
    createdAt: Date;
}

export type CreateMessageDTO = Pick<Message, 'tenantId' | 'sessionId' | 'wamid' | 'role' | 'content' | 'timestamp' | 'processed'>;
