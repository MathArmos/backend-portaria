import PrismaOccurrenceRepository from '../repositories/prisma/PrismaOccurrenceRepository';
import OccurrenceService from '../services/OccurrenceService';
import OccurrenceController from '../controllers/OccurrenceController';
import SpacesService from '../../../lib/spaces/SpacesService';
import { makeSituatorRepository } from '../../situator/factories/SituatorFactory';
import { condominiumRepository } from '../../condominium/factories/CondominiumFactories';
import { tenantReferenceValidator } from '../../../shared/validation/TenantReferenceValidatorFactory';
import { prisma } from '../../../database/prisma';

const occurrenceRepository = new PrismaOccurrenceRepository(prisma);
const situatorRepository = makeSituatorRepository();
const spacesService = new SpacesService();
const occurrenceService = new OccurrenceService(
  occurrenceRepository,
  situatorRepository,
  condominiumRepository,
  tenantReferenceValidator,
  spacesService,
);
const occurrenceController = new OccurrenceController(occurrenceService, spacesService);

export { occurrenceController, occurrenceService };
