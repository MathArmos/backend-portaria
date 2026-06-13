import { AppError } from '../../lib/errors/AppError';
import { IResidentRepository } from '../../modules/resident/repositories/IResidentRepository';
import { Resident } from '../../modules/resident/models/Resident';
import { ICondominiumRepository } from '../../modules/condominium/repositories/ICondominium';
import { IApartmentRepository } from '../../modules/apartment/repositories/IApartmentRepository';
import { Apartment } from '../../modules/apartment/models/Apartment';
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
    await this.loadResident(residentId, tenantId);
  }

  // findById(id, tenantId) IS tenant-scoped (FIX-05) → null-check only
  async assertCondominium(condominiumId: string, tenantId: string): Promise<void> {
    const condominium = await this.condominiumRepository.findById(condominiumId, tenantId);
    if (!condominium) {
      throw new AppError(404, 'Condominium not found');
    }
  }

  // findById(id, tenantId) IS tenant-scoped → null-check only
  async assertApartment(apartmentId: string, tenantId: string): Promise<void> {
    await this.loadApartment(apartmentId, tenantId);
  }

  // Loaders return the entity so assertReferences can enforce parent-child consistency
  // (a resident/apartment must belong to the condominium passed alongside it). Tenant
  // scoping alone does not catch pairing condominium A with a resident of condominium B
  // within the same tenant.
  private async loadResident(residentId: string, tenantId: string): Promise<Resident> {
    const resident = await this.residentRepository.findById(residentId, tenantId);
    if (!resident || resident.tenantId !== tenantId) {
      throw new AppError(404, 'Resident not found');
    }
    return resident;
  }

  private async loadApartment(apartmentId: string, tenantId: string): Promise<Apartment> {
    const apartment = await this.apartmentRepository.findById(apartmentId, tenantId);
    if (!apartment) {
      throw new AppError(404, 'Apartment not found');
    }
    return apartment;
  }

  // findById(id, tenantId) IS tenant-scoped → null-check only
  async assertSession(sessionId: string, tenantId: string): Promise<void> {
    const session = await this.sessionRepository.findById(sessionId, tenantId);
    if (!session) {
      throw new AppError(404, 'Session not found');
    }
  }

  // Skips null/undefined fields; order: container entities first.
  // Beyond tenant scoping, enforces hierarchy consistency: when a condominiumId is passed
  // alongside an apartmentId/residentId, the child must belong to that condominium. Returns
  // 422 (the references exist in the tenant, but the combination is invalid) — distinct from
  // the 404 a wrong-tenant reference raises, and it never reveals cross-tenant existence.
  async assertReferences(refs: TenantReferences, tenantId: string): Promise<void> {
    if (refs.condominiumId) await this.assertCondominium(refs.condominiumId, tenantId);

    if (refs.apartmentId) {
      const apartment = await this.loadApartment(refs.apartmentId, tenantId);
      if (refs.condominiumId && apartment.condominiumId !== refs.condominiumId) {
        throw new AppError(422, 'Apartment does not belong to the given condominium');
      }
    }

    if (refs.residentId) {
      const resident = await this.loadResident(refs.residentId, tenantId);
      if (refs.condominiumId && resident.condominiumId !== refs.condominiumId) {
        throw new AppError(422, 'Resident does not belong to the given condominium');
      }
    }

    if (refs.sessionId) await this.assertSession(refs.sessionId, tenantId);
  }
}
