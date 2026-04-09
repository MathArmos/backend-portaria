import InMemoryOccurrenceRepository from '../repositories/in-memory/InMemoryOccurrenceRepository';
import OccurrenceService from '../services/OccurrenceService';
import OccurrenceController from '../controllers/OccurrenceController';
import SpacesService from '../../../lib/spaces/SpacesService';

const occurrenceRepository = new InMemoryOccurrenceRepository();
const occurrenceService = new OccurrenceService(occurrenceRepository);
const spacesService = new SpacesService();
const occurrenceController = new OccurrenceController(occurrenceService, spacesService);

export { occurrenceController, occurrenceService };
