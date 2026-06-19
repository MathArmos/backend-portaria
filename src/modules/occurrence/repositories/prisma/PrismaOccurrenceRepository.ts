import { Prisma, PrismaClient } from '@prisma/client';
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

const INCLUDE = {
  attachments: true,
  resident: {
    select: {
      name: true,
      // unit removed from schema — apartment.identifier is mapped to unit by OccurrenceService.mapToPublicDTO
      apartment: { select: { identifier: true } },
      condominium: { select: { name: true } },
    },
  },
} as const;

class PrismaOccurrenceRepository implements IOccurrenceRepository {
  constructor(private prisma: PrismaClient) {}

  async create(data: CreateOccurrenceRepositoryDTO): Promise<Occurrence> {
    const result = await this.prisma.occurrence.create({
      data: {
        tenantId: data.tenantId,
        condominiumId: data.condominiumId,
        residentId: data.residentId,
        type: data.type,
        reason: data.reason ?? null,
        metadata:
          data.metadata !== undefined && data.metadata !== null
            ? (data.metadata as Prisma.InputJsonValue)
            : data.metadata === null
              ? Prisma.JsonNull
              : undefined,
        status: data.status,
        createdBy: data.createdBy,
      },
      include: INCLUDE,
    });

    // cast is intentional: runtime shape differs from Occurrence (resident.unit is absent, apartment is present)
    // OccurrenceService.mapToPublicDTO transforms the shape before returning to callers
    return result as unknown as Occurrence;
  }

  async findById(id: string, tenantId: string): Promise<Occurrence | null> {
    const result = await this.prisma.occurrence.findFirst({
      where: { id, tenantId },
      include: INCLUDE,
    });

    return result as unknown as Occurrence | null;
  }

  async findAll(tenantId: string): Promise<Occurrence[]> {
    const results = await this.prisma.occurrence.findMany({
      where: { tenantId },
      include: INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return results as unknown as Occurrence[];
  }

  async findByResidentId(residentId: string, tenantId: string): Promise<Occurrence[]> {
    const results = await this.prisma.occurrence.findMany({
      where: { residentId, tenantId },
      include: INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return results as unknown as Occurrence[];
  }

  async findByCondominiumId(condominiumId: string, tenantId: string): Promise<Occurrence[]> {
    const results = await this.prisma.occurrence.findMany({
      where: { condominiumId, tenantId },
      include: INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return results as unknown as Occurrence[];
  }

  async findByType(type: OccurrenceType, tenantId: string): Promise<Occurrence[]> {
    const results = await this.prisma.occurrence.findMany({
      where: { type, tenantId },
      include: INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return results as unknown as Occurrence[];
  }

  async findOpenByResident(
    residentId: string,
    type: OccurrenceType,
    tenantId: string,
  ): Promise<Occurrence | null> {
    const result = await this.prisma.occurrence.findFirst({
      where: {
        residentId,
        type,
        tenantId,
        status: { in: ['OPEN', 'IN_PROGRESS'] },
      },
      include: INCLUDE,
    });

    return result as unknown as Occurrence | null;
  }

  async update(id: string, tenantId: string, data: UpdateOccurrenceDTO): Promise<Occurrence> {
    const result = await this.prisma.occurrence.update({
      where: { id, tenantId },
      data,
      include: INCLUDE,
    });

    return result as unknown as Occurrence;
  }

  async createAttachment(data: CreateAttachmentDTO): Promise<OccurrenceAttachment> {
    return this.prisma.occurrenceAttachment.create({ data }) as unknown as OccurrenceAttachment;
  }

  async findAttachmentsByOccurrenceId(occurrenceId: string): Promise<OccurrenceAttachment[]> {
    return this.prisma.occurrenceAttachment.findMany({
      where: { occurrenceId },
    }) as unknown as OccurrenceAttachment[];
  }

  async groupByStatus(
    tenantId: string,
    statuses: OccurrenceStatus[],
  ): Promise<Array<{ status: OccurrenceStatus; count: number }>> {
    const rows = await this.prisma.occurrence.groupBy({
      by: ['status'],
      where: { tenantId, status: { in: statuses as any[] } },
      _count: { status: true },
      orderBy: { status: 'asc' },
    });

    return rows.map((row) => ({
      status: row.status as OccurrenceStatus,
      count: row._count.status,
    }));
  }
}

export default PrismaOccurrenceRepository;
