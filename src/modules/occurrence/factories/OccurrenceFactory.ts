import InMemoryOccurrenceRepository from '../repositories/in-memory/InMemoryOccurrenceRepository';
import OccurrenceService from '../services/OccurrenceService';
import OccurrenceController from '../controllers/OccurrenceController';
import SpacesService from '../../../lib/spaces/SpacesService';
import { makeSituatorRepository } from '../../situator/factories/SituatorFactory';

const occurrenceRepository = new InMemoryOccurrenceRepository();
const situatorRepository = makeSituatorRepository();
const occurrenceService = new OccurrenceService(occurrenceRepository, situatorRepository);
const spacesService = new SpacesService();
const occurrenceController = new OccurrenceController(occurrenceService, spacesService);

export { occurrenceController, occurrenceService };
