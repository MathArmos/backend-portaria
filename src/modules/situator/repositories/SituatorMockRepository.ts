import { ISituatorRepository } from "../interfaces/ISituatorRepository";
import {
  RegisterAccessDTO,
  RegisterAccessResult,
  CreateSituatorPersonDTO,
  SituatorPersonResult,
} from "../models/SituatorDTOs";

class SituatorMockRepository implements ISituatorRepository {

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
