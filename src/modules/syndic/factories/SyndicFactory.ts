import InMemorySyndicRepository from '../repositories/in-memory/InMemorySyndicRepository';
import SyndicService from '../services/SyndicService';
import SyndicController from '../controllers/SyndicController';

const syndicRepository = new InMemorySyndicRepository();
const syndicService = new SyndicService(syndicRepository);
const syndicController = new SyndicController(syndicService);

export { syndicController, syndicService };
