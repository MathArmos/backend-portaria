import { ISituatorRepository } from "../interfaces/ISituatorRepository";
import {
  RegisterAccessDTO,
  RegisterAccessResult,
  CreateSituatorPersonDTO,
  SituatorPersonResult,
} from "../models/SituatorDTOs";
import logger from '../../../lib/logger';
import SituatorAuthService from "../services/SituatorAuthService";
import { config } from '../../../lib/config';
import { CircuitBreaker } from '../../../lib/CircuitBreaker';

class SituatorHttpRepository implements ISituatorRepository {

  private readonly baseUrl: string;
  private readonly breaker: CircuitBreaker;

  constructor(
    private readonly authService: SituatorAuthService,
  ) {

    this.baseUrl = config.situatorBaseUrl;
    this.breaker = new CircuitBreaker('Situator');
  }

  async registerAccess(
    _tenantId: string,
    data: RegisterAccessDTO
  ): Promise<RegisterAccessResult> {

    const body: Record<string, unknown> = {
      accountCode: data.condominiumAccountId,
      eventCode: data.eventCode,
      message: data.message,
      priority: data.priority ?? 1,
      join: false,
    };

    if (data.description !== undefined) {

      body.description = data.description;
    }

    if (data.residentSituatorPersonId !== undefined) {

      body.person = { id: data.residentSituatorPersonId };
    }

    const response = await this.request('POST', '/api/remote-events', body);
    const json = await response.json() as { id?: number };

    return { situatorRef: String(json.id ?? crypto.randomUUID()) };
  }

  private assertSafeAccountId(accountId: string): void {

    if (!/^[a-zA-Z0-9_-]+$/.test(accountId)) {
      throw new Error(`Invalid accountId format: "${accountId}"`);
    }
  }

  async createPerson(
    _tenantId: string,
    accountId: string,
    data: CreateSituatorPersonDTO
  ): Promise<SituatorPersonResult> {

    this.assertSafeAccountId(accountId);

    const body: Record<string, unknown> = {
      name: data.name,
      active: data.active,
      personType: data.personType,
      integrationId: data.integrationId,
      accessPermission: data.accessPermission,
    };

    if (data.phone !== undefined) body.phone = data.phone;
    if (data.email !== undefined) body.email = data.email;
    if (data.cpf !== undefined) body.cpf = data.cpf;

    const response = await this.request('POST', `/api/accounts/${accountId}/people`, body);
    const json = await response.json() as { id: number };

    return { situatorPersonId: json.id };
  }

  async updatePerson(
    _tenantId: string,
    accountId: string,
    situatorPersonId: number,
    data: Partial<CreateSituatorPersonDTO>
  ): Promise<void> {

    this.assertSafeAccountId(accountId);

    await this.request('PUT', `/api/accounts/${accountId}/people/${situatorPersonId}`, data);
  }

  async deletePerson(
    _tenantId: string,
    accountId: string,
    situatorPersonId: number
  ): Promise<void> {

    this.assertSafeAccountId(accountId);

    await this.request('DELETE', `/api/accounts/${accountId}/people/${situatorPersonId}`);
  }

  private async request(
    method: string,
    path: string,
    body?: unknown
  ): Promise<Response> {

    return this.breaker.fire(async () => {

      const cookie = await this.authService.getCookieHeader();

      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

      if (response.status === 401) {

        this.authService.invalidate();

        return this.retryRequest(method, path, body);
      }

      if (!response.ok) {

        const raw = await response.text();
        const detail = raw.slice(0, 200);

        logger.error({ status: response.status, method, path, detail }, '[SituatorHttpRepository] API error');

        throw new Error(`Situator API error ${response.status} on ${method} ${path}`);
      }

      return response;
    });
  }

  private async retryRequest(
    method: string,
    path: string,
    body?: unknown
  ): Promise<Response> {

    const cookie = await this.authService.getCookieHeader();

    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {

      const raw = await response.text();
      const detail = raw.slice(0, 200);

      logger.error({ status: response.status, method, path, detail }, '[SituatorHttpRepository] API error (after retry)');

      throw new Error(`Situator API error ${response.status} on ${method} ${path} (after retry)`);
    }

    return response;
  }
}

export default SituatorHttpRepository;
