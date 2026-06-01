import {
  Occurrence,
  OccurrenceAttachment,
  OccurrenceType,
  CreateOccurrenceDTO,
  UpdateOccurrenceDTO,
  CreateAttachmentDTO,
} from '../models/Occurrence';
import { IOccurrenceRepository } from '../repositories/IOccurrenceRepository';
import { ISituatorRepository } from '../../situator/interfaces/ISituatorRepository';
import { ICondominiumRepository } from '../../condominium/repositories/ICondominium';
import { IOccurrenceGateway } from '../../../shared/contracts/IOccurrenceGateway';
import { TenantReferenceValidator } from '../../../shared/validation/TenantReferenceValidator';

const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

class OccurrenceService implements IOccurrenceGateway {

  constructor(
    private repository: IOccurrenceRepository,
    private situatorRepository: ISituatorRepository,
    private condominiumRepository: ICondominiumRepository,
    private referenceValidator: TenantReferenceValidator,
  ) {}

  // Translates the Prisma INCLUDE shape (resident.apartment.identifier) back to the
  // public DTO shape (resident.unit) so the frontend contract stays unchanged.
  private mapToPublicDTO(raw: any): Occurrence {

    if (raw?.resident?.apartment) {
      raw.resident.unit = raw.resident.apartment.identifier;
      delete raw.resident.apartment;
    }

    return raw as Occurrence;
  }

  async create(data: CreateOccurrenceDTO): Promise<Occurrence> {

    await this.referenceValidator.assertReferences(
      { residentId: data.residentId, condominiumId: data.condominiumId },
      data.tenantId,
    );

    const occurrence = await this.repository.create({ ...data, status: 'OPEN', metadata: data.metadata ?? null });

    return this.mapToPublicDTO(occurrence);
  }

  async findById(id: string, tenantId: string): Promise<Occurrence> {

    const occurrence = await this.repository.findById(id, tenantId);

    if (!occurrence) {
      throw new Error('Occurrence not found');
    }

    return this.mapToPublicDTO(occurrence);
  }

  async findAll(tenantId: string): Promise<Occurrence[]> {

    const results = await this.repository.findAll(tenantId);

    return results.map((r) => this.mapToPublicDTO(r));
  }

  async findByResidentId(residentId: string, tenantId: string): Promise<Occurrence[]> {

    const results = await this.repository.findByResidentId(residentId, tenantId);

    return results.map((r) => this.mapToPublicDTO(r));
  }

  async findOpenByResident(residentId: string, type: OccurrenceType, tenantId: string): Promise<Occurrence | null> {

    const result = await this.repository.findOpenByResident(residentId, type, tenantId);

    return result ? this.mapToPublicDTO(result) : null;
  }

  async findByCondominiumId(condominiumId: string, tenantId: string): Promise<Occurrence[]> {

    const results = await this.repository.findByCondominiumId(condominiumId, tenantId);

    return results.map((r) => this.mapToPublicDTO(r));
  }

  async update(id: string, tenantId: string, data: UpdateOccurrenceDTO): Promise<Occurrence> {

    const existing = await this.repository.findById(id, tenantId);

    if (!existing) {
      throw new Error('Occurrence not found');
    }

    const updated = await this.repository.update(id, tenantId, data);

    return this.mapToPublicDTO(updated);
  }

  async resolve(id: string, tenantId: string): Promise<Occurrence> {

    const existing = await this.repository.findById(id, tenantId);

    if (!existing) {
      throw new Error('Occurrence not found');
    }

    if (existing.status !== 'OPEN' && existing.status !== 'IN_PROGRESS') {
      throw new Error('Only OPEN or IN_PROGRESS occurrences can be resolved');
    }

    const updated = await this.repository.update(id, tenantId, { status: 'RESOLVED', resolvedAt: new Date() });

    return this.mapToPublicDTO(updated);
  }

  async startProgress(id: string, tenantId: string): Promise<Occurrence> {

    const existing = await this.repository.findById(id, tenantId);

    if (!existing) {
      throw new Error('Occurrence not found');
    }

    if (existing.status !== 'OPEN') {
      throw new Error('Only OPEN occurrences can be moved to IN_PROGRESS');
    }

    const updated = await this.repository.update(id, tenantId, { status: 'IN_PROGRESS' });

    return this.mapToPublicDTO(updated);
  }

  // TM-002: executeBlock is an operator-only action, not exposed to the LLM pipeline.
  // Called exclusively via the protected REST endpoint PATCH /occurrences/:id/execute-block.
  // SEC: situatorAccountId is resolved from the DB (condominium record) — never accepted from caller input.
  async executeBlock(
    occurrenceId: string,
    tenantId: string,
    situatorPersonId: number,
  ): Promise<Occurrence> {

    const occurrence = await this.repository.findById(occurrenceId, tenantId);

    if (!occurrence) {
      throw new Error('Occurrence not found');
    }

    if (occurrence.type !== 'BLOQUEIO_EXCLUSAO') {
      throw new Error('Occurrence is not of type BLOQUEIO_EXCLUSAO');
    }

    if (occurrence.status !== 'OPEN' && occurrence.status !== 'IN_PROGRESS') {
      throw new Error('Occurrence must be OPEN or IN_PROGRESS to execute block');
    }

    const condominium = await this.condominiumRepository.findById(occurrence.condominiumId, tenantId);

    if (!condominium?.situatorAccountId) {
      throw new Error('Condominium does not have a Situator account configured');
    }

    await this.situatorRepository.deletePerson(tenantId, condominium.situatorAccountId, situatorPersonId);

    const updated = await this.repository.update(occurrenceId, tenantId, { status: 'RESOLVED', resolvedAt: new Date() });

    return this.mapToPublicDTO(updated);
  }

  async addAttachment(occurrenceId: string, tenantId: string, data: Omit<CreateAttachmentDTO, 'occurrenceId'>): Promise<OccurrenceAttachment> {

    const existing = await this.repository.findById(occurrenceId, tenantId);

    if (!existing) {
      throw new Error('Occurrence not found');
    }

    if (data.sizeBytes > MAX_ATTACHMENT_SIZE_BYTES) {
      throw new Error('File exceeds maximum allowed size of 10 MB');
    }

    return this.repository.createAttachment({ ...data, occurrenceId });
  }
}

export default OccurrenceService;
