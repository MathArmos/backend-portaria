import {
  SituatorCondominiumProcedures,
  RegisterAccessDTO,
  RegisterAccessResult,
  CreateSituatorPersonDTO,
  SituatorPersonResult,
} from "../models/SituatorDTOs";

export interface ISituatorRepository {
  // RF-01
  getCondominiumProcedures(
    tenantId: string,
    condominiumId: string
  ): Promise<SituatorCondominiumProcedures>;

  // RF-02
  registerAccess(
    tenantId: string,
    data: RegisterAccessDTO
  ): Promise<RegisterAccessResult>;

  // RF-03
  createPerson(
    tenantId: string,
    accountId: string,
    data: CreateSituatorPersonDTO
  ): Promise<SituatorPersonResult>;

  updatePerson(
    tenantId: string,
    accountId: string,
    situatorPersonId: number,
    data: Partial<CreateSituatorPersonDTO>
  ): Promise<void>;

  deletePerson(
    tenantId: string,
    accountId: string,
    situatorPersonId: number
  ): Promise<void>;
}
