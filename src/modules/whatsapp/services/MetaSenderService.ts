import { IConversationStateStore } from '../../../lib/conversation-state/IConversationStateStore';
import logger from '../../../lib/logger';
import { CircuitBreaker } from '../../../lib/CircuitBreaker';
import { CircuitOpenError } from '../../../lib/errors/CircuitOpenError';
import { IMessageSender } from '../../../shared/contracts/IMessageSender';

class MetaSenderService implements IMessageSender {
  private readonly breaker: CircuitBreaker;

  constructor() {
    this.breaker = new CircuitBreaker('Meta');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * fetch with an AbortController timeout so a hung Meta response aborts instead
   * of stalling the worker (GR-4.1). The abort surfaces as a rejection that the
   * CircuitBreaker counts; the timer is unref'd and always cleared.
   */
  private async fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const timeoutMs = parseInt(process.env.META_FETCH_TIMEOUT_MS ?? '10000', 10);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    if (typeof timer.unref === 'function') timer.unref();

    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  private async fetchWithRetry(url: string, init: RequestInit, maxRetries = 3): Promise<Response> {
    let lastResponse: Response | undefined;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const res = await this.fetchWithTimeout(url, init);

      if (res.ok) {
        return res;
      }

      lastResponse = res;

      if (attempt < maxRetries) {
        await this.sleep(1000 * Math.pow(2, attempt - 1));
      }
    }

    return lastResponse!;
  }

  /**
   * RF-3.2: distinguish an expired/invalid `META_ACCESS_TOKEN` (Meta error
   * `code: 190`) from generic send failures. A 190 yields a CRITICAL, distinctly
   * named line so it is alertable in Cloud Logging; everything else falls back to
   * the generic error-body log. `errorBody` is the raw Graph API response text.
   */
  private logSendFailure(
    context: { to: string; status: number | undefined; templateName?: string },
    errorBody: string,
  ): void {
    let code: number | undefined;

    try {
      const parsed = JSON.parse(errorBody) as { error?: { code?: number } };
      code = parsed.error?.code;
    } catch {
      // Non-JSON body — fall through to the generic log below.
    }

    if (code === 190) {
      logger.error({ ...context, code }, '[MetaSender] META_ACCESS_TOKEN invalid (code 190)');
      return;
    }

    logger.error({ ...context, errorBody }, '[MetaSender] Meta API error body');
  }

  async sendText(to: string, text: string): Promise<void> {
    const phoneNumberId = process.env.META_PHONE_NUMBER_ID;
    const token = process.env.META_ACCESS_TOKEN;

    if (!phoneNumberId || !token) {
      logger.error('[MetaSender] META_PHONE_NUMBER_ID or META_ACCESS_TOKEN is not set');
      return;
    }

    const url = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;

    const body = {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: text },
    };

    let responseStatus: number | undefined;

    try {
      await this.breaker.fire(async () => {
        const response = await this.fetchWithRetry(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          responseStatus = response.status;
          const errorBody = await response.text();
          this.logSendFailure({ to, status: responseStatus }, errorBody);
          throw new Error('[MetaSender] Failed to send message');
        }
      });
    } catch (err: unknown) {
      if (err instanceof CircuitOpenError) {
        logger.warn({ to }, '[MetaSender] circuit open — message dropped');
        return;
      }

      logger.error({ to, status: responseStatus }, '[MetaSender] Failed to send message');
    }
  }

  async sendTemplate(
    to: string,
    templateName: string,
    languageCode: string,
    components?: object[],
  ): Promise<boolean> {
    const phoneNumberId = process.env.META_PHONE_NUMBER_ID;
    const token = process.env.META_ACCESS_TOKEN;

    if (!phoneNumberId || !token) {
      logger.error('[MetaSender] META_PHONE_NUMBER_ID or META_ACCESS_TOKEN is not set');
      return false;
    }

    const url = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;

    const body = {
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
        components: components ?? [],
      },
    };

    let responseStatus: number | undefined;

    try {
      await this.breaker.fire(async () => {
        const response = await this.fetchWithRetry(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          responseStatus = response.status;
          const errorBody = await response.text();
          this.logSendFailure({ to, status: responseStatus, templateName }, errorBody);
          throw new Error('[MetaSender] Failed to send template');
        }
      });

      return true;
    } catch (err: unknown) {
      if (err instanceof CircuitOpenError) {
        logger.warn({ to }, '[MetaSender] circuit open — template dropped');
        return false;
      }

      logger.error(
        { to, templateName, status: responseStatus },
        '[MetaSender] Failed to send template',
      );
      return false;
    }
  }

  async sendReadReceipt(wamid: string): Promise<void> {
    const phoneNumberId = process.env.META_PHONE_NUMBER_ID;
    const token = process.env.META_ACCESS_TOKEN;

    if (!phoneNumberId || !token) {
      logger.error('[MetaSender] META_PHONE_NUMBER_ID or META_ACCESS_TOKEN is not set');
      return;
    }

    const url = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;

    const body = {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: wamid,
    };

    const response = await this.fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      logger.error({ wamid, status: response.status }, '[MetaSender] Failed to send read receipt');
    }
  }

  async sendTextOrFallback(
    to: string,
    text: string,
    stateStore: IConversationStateStore,
    tenantId: string,
  ): Promise<void> {
    const windowKey = `session:${to}:last_message`;
    const withinWindow = await stateStore.exists(tenantId, windowKey);

    if (withinWindow) {
      await this.sendText(to, text);

      return;
    }

    const templateName = process.env.META_TEMPLATE_REATIVACAO ?? 'guardian_fora_janela';
    const languageCode = process.env.META_TEMPLATE_LANGUAGE ?? 'pt_BR';

    await this.sendTemplate(to, templateName, languageCode);

    logger.warn({ to }, '[MetaSender] 24h window closed — sending reactivation template');
  }
}

export default MetaSenderService;
