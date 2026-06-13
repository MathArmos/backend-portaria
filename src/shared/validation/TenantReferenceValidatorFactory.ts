import { TenantReferenceValidator } from './TenantReferenceValidator';
import { residentRepository } from '../../modules/resident/factories/ResidentFactory';
import { condominiumRepository } from '../../modules/condominium/factories/CondominiumFactories';
import { apartmentRepository } from '../../modules/apartment/factories/ApartmentFactory';
import { sessionRepository } from '../../modules/session/factories/SessionFactory';

export const tenantReferenceValidator = new TenantReferenceValidator(
  residentRepository,
  condominiumRepository,
  apartmentRepository,
  sessionRepository,
);
