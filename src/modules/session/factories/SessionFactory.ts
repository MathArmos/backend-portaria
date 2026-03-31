import { InMemorySessionRepository } from '../repositories/in-memory/InMemorySessionRepository';
import SessionService from '../services/SessionService';

const sessionRepository = new InMemorySessionRepository();
const sessionService = new SessionService(sessionRepository);

export { sessionService };
