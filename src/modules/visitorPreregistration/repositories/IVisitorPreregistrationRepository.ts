import {
  VisitorPreregistration,
  CreateVisitorPreregistrationDTO,
} from '../models/VisitorPreregistration';

export interface IVisitorPreregistrationRepository {
  create(data: CreateVisitorPreregistrationDTO): Promise<VisitorPreregistration>;
  findById(tenantId: string, id: string): Promise<VisitorPreregistration | null>;
  findByResidentId(tenantId: string, residentId: string): Promise<VisitorPreregistration[]>;
  findBySituatorPersonId(
    tenantId: string,
    situatorPersonId: number,
  ): Promise<VisitorPreregistration | null>;
}
