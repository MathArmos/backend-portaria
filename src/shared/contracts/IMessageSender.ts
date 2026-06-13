import type { Redis } from 'ioredis';

export interface IMessageSender {
  sendText(to: string, text: string): Promise<void>;
  sendTemplate(to: string, templateName: string, languageCode: string, components?: object[]): Promise<void>;
  sendReadReceipt(wamid: string): Promise<void>;
  sendTextOrFallback(to: string, text: string, redis: Redis): Promise<void>;
}
