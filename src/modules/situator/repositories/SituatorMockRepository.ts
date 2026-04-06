import { ISituatorRepository } from "../interfaces/ISituatorRepository";
import {
  SituatorCondominiumProcedures,
  RegisterAccessDTO,
  RegisterAccessResult,
  CreateSituatorPersonDTO,
  SituatorPersonResult,
} from "../models/SituatorDTOs";

class SituatorMockRepository implements ISituatorRepository {

  async getCondominiumProcedures(
    _tenantId: string,
    _condominiumId: string
  ): Promise<SituatorCondominiumProcedures> {

    return {
      requiresVisitorDocument: true,
      requiresProviderDocument: true,
      allowsRemoteAuthorization: true,
      maxSimultaneousVisitors: null,
      customProcedures: null,
      serviceProviderAllowedHours: { start: "08:00", end: "18:00" },
      realEstateAgentAllowedHours: { start: "09:00", end: "17:00" },
    };
  }

  async registerAccess(
    _tenantId: string,
    _data: RegisterAccessDTO
  ): Promise<RegisterAccessResult> {

    return { situatorRef: crypto.randomUUID() };
  }

  async createPerson(
    _tenantId: string,
    _accountId: string,
    _data: CreateSituatorPersonDTO
  ): Promise<SituatorPersonResult> {

    return { situatorPersonId: Date.now() };
  }

  async updatePerson(
    _tenantId: string,
    _accountId: string,
    _situatorPersonId: number,
    _data: Partial<CreateSituatorPersonDTO>
  ): Promise<void> {
    // no-op: mock apenas simula sucesso
  }

  async deletePerson(
    _tenantId: string,
    _accountId: string,
    _situatorPersonId: number
  ): Promise<void> {
    // no-op: mock apenas simula sucesso
  }
}

export default SituatorMockRepository;
