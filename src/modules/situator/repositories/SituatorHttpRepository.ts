import { ISituatorRepository } from "../interfaces/ISituatorRepository";
import {
  RegisterAccessDTO,
  RegisterAccessResult,
  CreateSituatorPersonDTO,
  SituatorPersonResult,
} from "../models/SituatorDTOs";
import SituatorAuthService from "../services/SituatorAuthService";

class SituatorHttpRepository implements ISituatorRepository {

  private readonly baseUrl: string;

  constructor(
    private readonly authService: SituatorAuthService,
  ) {

    this.baseUrl = process.env.SITUATOR_BASE_URL!;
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

  async createPerson(
    _tenantId: string,
    accountId: string,
    data: CreateSituatorPersonDTO
  ): Promise<SituatorPersonResult> {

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

    await this.request('PUT', `/api/accounts/${accountId}/people/${situatorPersonId}`, data);
  }

  async deletePerson(
    _tenantId: string,
    accountId: string,
    situatorPersonId: number
  ): Promise<void> {

    await this.request('DELETE', `/api/accounts/${accountId}/people/${situatorPersonId}`);
  }

  private async request(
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

    if (response.status === 401) {

      this.authService.invalidate();

      return this.retryRequest(method, path, body);
    }

    if (!response.ok) {

      const text = await response.text();

      throw new Error(`Situator API error ${response.status} on ${method} ${path}: ${text}`);
    }

    return response;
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

      const text = await response.text();

      throw new Error(`Situator API error ${response.status} on ${method} ${path} (after retry): ${text}`);
    }

    return response;
  }
}

export default SituatorHttpRepository;
