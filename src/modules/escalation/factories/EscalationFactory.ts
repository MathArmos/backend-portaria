import InMemoryEscalationRepository from "../repositories/in-memory/InMemoryEscalationRepository";
import EscalationService from "../services/EscalationService";
import EscalationController from "../controllers/EscalationController";

const escalationRepository = new InMemoryEscalationRepository();
const escalationService = new EscalationService(escalationRepository);
const escalationController = new EscalationController(escalationService);

export { escalationController, escalationService };
