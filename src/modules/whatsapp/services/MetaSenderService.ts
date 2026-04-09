import { Redis } from 'ioredis';

class MetaSenderService {

  async sendText(to: string, text: string): Promise<void> {

    const phoneNumberId = process.env.META_PHONE_NUMBER_ID;
    const token = process.env.META_ACCESS_TOKEN;

    if (!phoneNumberId || !token) {
      console.error('[MetaSender] META_PHONE_NUMBER_ID or META_ACCESS_TOKEN is not set');
      return;
    }

    const url = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;

    const body = {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: text },
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {

      const errorText = await response.text();

      console.error(`[MetaSender] Failed to send message to ${to}: ${response.status} ${errorText}`);
    }
  }

  async sendTemplate(
    to: string,
    templateName: string,
    languageCode: string,
    components?: object[],
  ): Promise<void> {

    const phoneNumberId = process.env.META_PHONE_NUMBER_ID;
    const token = process.env.META_ACCESS_TOKEN;

    if (!phoneNumberId || !token) {
      console.error('[MetaSender] META_PHONE_NUMBER_ID or META_ACCESS_TOKEN is not set');
      return;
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

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {

      const errorText = await response.text();

      console.error(`[MetaSender] Failed to send template to ${to}: ${response.status} ${errorText}`);
    }
  }

  async sendReadReceipt(wamid: string): Promise<void> {

    const phoneNumberId = process.env.META_PHONE_NUMBER_ID;
    const token = process.env.META_ACCESS_TOKEN;

    if (!phoneNumberId || !token) {
      console.error('[MetaSender] META_PHONE_NUMBER_ID or META_ACCESS_TOKEN is not set');
      return;
    }

    const url = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;

    const body = {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: wamid,
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {

      const errorText = await response.text();

      console.error(`[MetaSender] Failed to send read receipt for wamid=${wamid}: ${response.status} ${errorText}`);
    }
  }

  async sendTextOrFallback(to: string, text: string, redis: Redis): Promise<void> {

    const windowKey = `session:${to}:last_message`;
    const withinWindow = (await redis.get(windowKey)) !== null;

    if (withinWindow) {

      await this.sendText(to, text);

      return;
    }

    const templateName = process.env.META_TEMPLATE_REATIVACAO ?? 'guardian_fora_janela';
    const languageCode = process.env.META_TEMPLATE_LANGUAGE ?? 'pt_BR';

    await this.sendTemplate(to, templateName, languageCode);

    console.warn(`[MetaSender] Janela 24h fechada para ${to} — template de reativação enviado`);
  }
}

export default MetaSenderService;