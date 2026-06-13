import InMemorySyndicRepository from '../repositories/in-memory/InMemorySyndicRepository';
import SyndicService from '../services/SyndicService';
import SyndicController from '../controllers/SyndicController';
import { tenantReferenceValidator } from '../../../shared/validation/TenantReferenceValidatorFactory';

const syndicRepository = new InMemorySyndicRepository();
const syndicService = new SyndicService(syndicRepository, tenantReferenceValidator);
const syndicController = new SyndicController(syndicService);

export { syndicController, syndicService };
