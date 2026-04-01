import { InMemoryActionRepository } from '../repositories/in-memory/InMemoryActionRepository';
import ActionService from '../services/ActionService';

const actionRepository = new InMemoryActionRepository();
const actionService = new ActionService(actionRepository);

export { actionService };
