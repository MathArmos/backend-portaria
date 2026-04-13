import InMemoryOccurrenceRepository from '../repositories/in-memory/InMemoryOccurrenceRepository';
import OccurrenceService from '../services/OccurrenceService';
import OccurrenceController from '../controllers/OccurrenceController';
import SpacesService from '../../../lib/spaces/SpacesService';
import { makeSituatorRepository } from '../../situator/factories/SituatorFactory';
import { condominiumRepository } from '../../condominium/factories/CondominiumFactories';

const occurrenceRepository = new InMemoryOccurrenceRepository();
const situatorRepository = makeSituatorRepository();
const occurrenceService = new OccurrenceService(occurrenceRepository, situatorRepository, condominiumRepository);
const spacesService = new SpacesService();
const occurrenceController = new OccurrenceController(occurrenceService, spacesService);

export { occurrenceController, occurrenceService };
