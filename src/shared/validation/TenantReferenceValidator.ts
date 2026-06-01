import { AppError } from '../../lib/errors/AppError';
import { IResidentRepository } from '../../modules/resident/repositories/IResidentRepository';
import { ICondominiumRepository } from '../../modules/condominium/repositories/ICondominium';
import { IApartmentRepository } from '../../modules/apartment/repositories/IApartmentRepository';
import { ISessionRepository } from '../../modules/session/repositories/ISessionRepository';

export interface TenantReferences {
  residentId?: string | null;
  condominiumId?: string | null;
  apartmentId?: string | null;
  sessionId?: string | null;
}

export class TenantReferenceValidator {

  constructor(
    private residentRepository: IResidentRepository,
    private condominiumRepository: ICondominiumRepository,
    private apartmentRepository: IApartmentRepository,
    private sessionRepository: ISessionRepository,
  ) {}

  // findById(id, tenantId) IS tenant-scoped (FIX-05) → defensive .tenantId compare retained
  async assertResident(residentId: string, tenantId: string): Promise<void> {
    const resident = await this.residentRepository.findById(residentId, tenantId);
    if (!resident || resident.tenantId !== tenantId) {
      throw new AppError(404, 'Resident not found');
    }
  }

  // findById(id) is NOT tenant-scoped → fetch then compare .tenantId
  async assertCondominium(condominiumId: string, tenantId: string): Promise<void> {
    const condominium = await this.condominiumRepository.findById(condominiumId);
    if (!condominium || condominium.tenantId !== tenantId) {
      throw new AppError(404, 'Condominium not found');
    }
  }

  // findById(id, tenantId) IS tenant-scoped → null-check only
  async assertApartment(apartmentId: string, tenantId: string): Promise<void> {
    const apartment = await this.apartmentRepository.findById(apartmentId, tenantId);
    if (!apartment) {
      throw new AppError(404, 'Apartment not found');
    }
  }

  // findById(id, tenantId) IS tenant-scoped → null-check only
  async assertSession(sessionId: string, tenantId: string): Promise<void> {
    const session = await this.sessionRepository.findById(sessionId, tenantId);
    if (!session) {
      throw new AppError(404, 'Session not found');
    }
  }

  // Skips null/undefined fields; order: container entities first
  async assertReferences(refs: TenantReferences, tenantId: string): Promise<void> {
    if (refs.condominiumId) await this.assertCondominium(refs.condominiumId, tenantId);
    if (refs.apartmentId)   await this.assertApartment(refs.apartmentId, tenantId);
    if (refs.residentId)    await this.assertResident(refs.residentId, tenantId);
    if (refs.sessionId)     await this.assertSession(refs.sessionId, tenantId);
  }
}
