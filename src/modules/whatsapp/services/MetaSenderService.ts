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
}

export default MetaSenderService;