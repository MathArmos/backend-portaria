import type {
  VisitorPreregistration,
  CreateVisitorPreregistrationDTO,
} from '../../modules/visitorPreregistration/models/VisitorPreregistration';

export interface IVisitorPreregistrationGateway {
  create(input: CreateVisitorPreregistrationDTO): Promise<VisitorPreregistration>;
  findByResidentId(tenantId: string, residentId: string): Promise<VisitorPreregistration[]>;
}
