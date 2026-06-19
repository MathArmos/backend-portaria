import type {
  Occurrence,
  CreateOccurrenceDTO,
  OccurrenceType,
} from '../../modules/occurrence/models/Occurrence';

export interface IOccurrenceGateway {
  create(input: CreateOccurrenceDTO): Promise<Occurrence>;
  findByResidentId(residentId: string, tenantId: string): Promise<Occurrence[]>;
  findOpenByResident(
    residentId: string,
    type: OccurrenceType,
    tenantId: string,
  ): Promise<Occurrence | null>;
}
