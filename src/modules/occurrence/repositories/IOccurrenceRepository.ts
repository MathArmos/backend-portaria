import {
  Occurrence,
  OccurrenceAttachment,
  OccurrenceType,
  OccurrenceStatus,
  CreateOccurrenceRepositoryDTO,
  UpdateOccurrenceDTO,
  CreateAttachmentDTO,
} from '../models/Occurrence';

export interface IOccurrenceRepository {
  create(data: CreateOccurrenceRepositoryDTO): Promise<Occurrence>;
  findById(id: string, tenantId: string): Promise<Occurrence | null>;
  findAll(tenantId: string): Promise<Occurrence[]>;
  findByResidentId(residentId: string, tenantId: string): Promise<Occurrence[]>;
  findByCondominiumId(condominiumId: string, tenantId: string): Promise<Occurrence[]>;
  findByType(type: OccurrenceType, tenantId: string): Promise<Occurrence[]>;
  findOpenByResident(
    residentId: string,
    type: OccurrenceType,
    tenantId: string,
  ): Promise<Occurrence | null>;
  update(id: string, tenantId: string, data: UpdateOccurrenceDTO): Promise<Occurrence>;
  createAttachment(data: CreateAttachmentDTO): Promise<OccurrenceAttachment>;
  findAttachmentsByOccurrenceId(occurrenceId: string): Promise<OccurrenceAttachment[]>;
  groupByStatus(
    tenantId: string,
    statuses: OccurrenceStatus[],
  ): Promise<Array<{ status: OccurrenceStatus; count: number }>>;
}
