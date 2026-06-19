import {
  Occurrence,
  OccurrenceAttachment,
  OccurrenceType,
  OccurrenceStatus,
  CreateOccurrenceRepositoryDTO,
  UpdateOccurrenceDTO,
  CreateAttachmentDTO,
} from '../../models/Occurrence';
import { IOccurrenceRepository } from '../IOccurrenceRepository';

class InMemoryOccurrenceRepository implements IOccurrenceRepository {
  public storage: Occurrence[] = [];
  public attachmentStorage: OccurrenceAttachment[] = [];

  async create(data: CreateOccurrenceRepositoryDTO): Promise<Occurrence> {
    const now = new Date();

    const occurrence: Occurrence = {
      id: crypto.randomUUID(),
      tenantId: data.tenantId,
      condominiumId: data.condominiumId,
      residentId: data.residentId,
      type: data.type,
      reason: data.reason ?? null,
      metadata: data.metadata ?? null,
      status: data.status,
      createdBy: data.createdBy,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
      attachments: [],
    };

    this.storage.push(occurrence);

    return occurrence;
  }

  async findById(id: string, tenantId: string): Promise<Occurrence | null> {
    const occurrence = this.storage.find((o) => o.id === id && o.tenantId === tenantId);

    return occurrence ?? null;
  }

  async findAll(tenantId: string): Promise<Occurrence[]> {
    return this.storage.filter((o) => o.tenantId === tenantId);
  }

  async findByResidentId(residentId: string, tenantId: string): Promise<Occurrence[]> {
    return this.storage.filter((o) => o.residentId === residentId && o.tenantId === tenantId);
  }

  async findByCondominiumId(condominiumId: string, tenantId: string): Promise<Occurrence[]> {
    return this.storage.filter((o) => o.condominiumId === condominiumId && o.tenantId === tenantId);
  }

  async findByType(type: OccurrenceType, tenantId: string): Promise<Occurrence[]> {
    return this.storage.filter((o) => o.type === type && o.tenantId === tenantId);
  }

  async findOpenByResident(
    residentId: string,
    type: OccurrenceType,
    tenantId: string,
  ): Promise<Occurrence | null> {
    const occurrence = this.storage.find(
      (o) =>
        o.residentId === residentId &&
        o.type === type &&
        o.tenantId === tenantId &&
        (o.status === 'OPEN' || o.status === 'IN_PROGRESS'),
    );

    return occurrence ?? null;
  }

  async update(id: string, tenantId: string, data: UpdateOccurrenceDTO): Promise<Occurrence> {
    const index = this.storage.findIndex((o) => o.id === id && o.tenantId === tenantId);

    const updated: Occurrence = {
      ...this.storage[index],
      ...data,
      updatedAt: new Date(),
    };

    this.storage[index] = updated;

    return updated;
  }

  async createAttachment(data: CreateAttachmentDTO): Promise<OccurrenceAttachment> {
    const attachment: OccurrenceAttachment = {
      id: crypto.randomUUID(),
      occurrenceId: data.occurrenceId,
      url: data.url,
      fileType: data.fileType,
      sizeBytes: data.sizeBytes,
      createdAt: new Date(),
    };

    this.attachmentStorage.push(attachment);

    return attachment;
  }

  async findAttachmentsByOccurrenceId(occurrenceId: string): Promise<OccurrenceAttachment[]> {
    return this.attachmentStorage.filter((a) => a.occurrenceId === occurrenceId);
  }

  async groupByStatus(
    tenantId: string,
    statuses: OccurrenceStatus[],
  ): Promise<Array<{ status: OccurrenceStatus; count: number }>> {
    const counts = new Map<OccurrenceStatus, number>();

    for (const o of this.storage) {
      if (o.tenantId === tenantId && statuses.includes(o.status)) {
        counts.set(o.status, (counts.get(o.status) ?? 0) + 1);
      }
    }

    const STATUS_ORDER: Record<string, number> = { OPEN: 0, IN_PROGRESS: 1, RESOLVED: 2 };

    return Array.from(counts.entries())
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99));
  }
}

export default InMemoryOccurrenceRepository;
