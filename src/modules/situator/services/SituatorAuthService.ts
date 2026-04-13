import logger from '../../../lib/logger';
import { config } from '../../../lib/config';

class SituatorAuthService {

  private cookieHeader: string | null = null;
  private readonly baseUrl: string;
  private readonly token: string;

  constructor() {

    this.baseUrl = config.situatorBaseUrl;
    this.token = config.situatorToken;
  }

  async getCookieHeader(): Promise<string> {

    if (this.cookieHeader) {

      return this.cookieHeader;
    }

    await this.authenticate();

    return this.cookieHeader!;
  }

  invalidate(): void {

    this.cookieHeader = null;
  }

  private async authenticate(): Promise<void> {

    const response = await fetch(`${this.baseUrl}/api/login/from-token`, {
      headers: { Authorization: `Bearer ${this.token}` },
    });

    if (!response.ok) {

      logger.error({ status: response.status }, '[SituatorAuthService] Authentication failed');

      throw new Error(`Situator auth failed with status ${response.status}`);
    }

    const setCookie = response.headers.get('set-cookie');

    if (!setCookie) {

      logger.error('[SituatorAuthService] No Set-Cookie header in response');

      throw new Error('Situator auth: no Set-Cookie header in response');
    }

    const match = setCookie.match(/Seventh\.Auth=[^;]+/);

    if (!match) {

      logger.error('[SituatorAuthService] Seventh.Auth cookie not found');

      throw new Error('Situator auth: Seventh.Auth cookie not found in Set-Cookie header');
    }

    this.cookieHeader = match[0];
  }
}

export default SituatorAuthService;
