class SituatorAuthService {

  private cookieHeader: string | null = null;
  private readonly baseUrl: string;
  private readonly token: string;

  constructor() {

    this.baseUrl = process.env.SITUATOR_BASE_URL!;
    this.token = process.env.SITUATOR_TOKEN!;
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

      throw new Error(`Situator auth failed with status ${response.status}`);
    }

    const setCookie = response.headers.get('set-cookie');

    if (!setCookie) {

      throw new Error('Situator auth: no Set-Cookie header in response');
    }

    const match = setCookie.match(/Seventh\.Auth=[^;]+/);

    if (!match) {

      throw new Error('Situator auth: Seventh.Auth cookie not found in Set-Cookie header');
    }

    this.cookieHeader = match[0];
  }
}

export default SituatorAuthService;
