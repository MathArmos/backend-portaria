import type { Redis } from 'ioredis';

export interface IMessageSender {
  sendText(to: string, text: string): Promise<void>;
  /** Resolves true when the template was accepted by Meta, false on circuit-open / non-ok / error. */
  sendTemplate(
    to: string,
    templateName: string,
    languageCode: string,
    components?: object[],
  ): Promise<boolean>;
  sendReadReceipt(wamid: string): Promise<void>;
  sendTextOrFallback(to: string, text: string, redis: Redis): Promise<void>;
}
