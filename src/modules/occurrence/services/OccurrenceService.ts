import {
  Occurrence,
  OccurrenceAttachment,
  CreateOccurrenceDTO,
  UpdateOccurrenceDTO,
  CreateAttachmentDTO,
} from '../models/Occurrence';
import { IOccurrenceRepository } from '../repositories/IOccurrenceRepository';
import { ISituatorRepository } from '../../situator/interfaces/ISituatorRepository';
import { ICondominiumRepository } from '../../condominium/repositories/ICondominium';

const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

class OccurrenceService {

  constructor(
    private repository: IOccurrenceRepository,
    private situatorRepository: ISituatorRepository,
    private condominiumRepository: ICondominiumRepository,
  ) {}

  async create(data: CreateOccurrenceDTO): Promise<Occurrence> {

    return this.repository.create({ ...data, status: 'OPEN', metadata: data.metadata ?? null });
  }

  async findById(id: string, tenantId: string): Promise<Occurrence> {

    const occurrence = await this.repository.findById(id, tenantId);

    if (!occurrence) {
      throw new Error('Occurrence not found');
    }

    return occurrence;
  }

  async findAll(tenantId: string): Promise<Occurrence[]> {

    return this.repository.findAll(tenantId);
  }

  async findByResidentId(residentId: string, tenantId: string): Promise<Occurrence[]> {

    return this.repository.findByResidentId(residentId, tenantId);
  }

  async findByCondominiumId(condominiumId: string, tenantId: string): Promise<Occurrence[]> {

    return this.repository.findByCondominiumId(condominiumId, tenantId);
  }

  async update(id: string, tenantId: string, data: UpdateOccurrenceDTO): Promise<Occurrence> {

    const existing = await this.repository.findById(id, tenantId);

    if (!existing) {
      throw new Error('Occurrence not found');
    }

    return this.repository.update(id, tenantId, data);
  }

  async resolve(id: string, tenantId: string): Promise<Occurrence> {

    const existing = await this.repository.findById(id, tenantId);

    if (!existing) {
      throw new Error('Occurrence not found');
    }

    if (existing.status !== 'OPEN' && existing.status !== 'IN_PROGRESS') {
      throw new Error('Only OPEN or IN_PROGRESS occurrences can be resolved');
    }

    return this.repository.update(id, tenantId, { status: 'RESOLVED', resolvedAt: new Date() });
  }

  async startProgress(id: string, tenantId: string): Promise<Occurrence> {

    const existing = await this.repository.findById(id, tenantId);

    if (!existing) {
      throw new Error('Occurrence not found');
    }

    if (existing.status !== 'OPEN') {
      throw new Error('Only OPEN occurrences can be moved to IN_PROGRESS');
    }

    return this.repository.update(id, tenantId, { status: 'IN_PROGRESS' });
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

    const condominium = await this.condominiumRepository.findById(occurrence.condominiumId);

    if (!condominium?.situatorAccountId) {
      throw new Error('Condominium does not have a Situator account configured');
    }

    await this.situatorRepository.deletePerson(tenantId, condominium.situatorAccountId, situatorPersonId);

    return this.repository.update(occurrenceId, tenantId, { status: 'RESOLVED', resolvedAt: new Date() });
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
