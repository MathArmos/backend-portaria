import type { Occurrence, CreateOccurrenceDTO } from '../../modules/occurrence/models/Occurrence';

export interface IOccurrenceGateway {
  create(input: CreateOccurrenceDTO): Promise<Occurrence>;
  findByResidentId(residentId: string, tenantId: string): Promise<Occurrence[]>;
}
