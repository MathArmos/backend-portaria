import InMemoryResidentRepository from "../repositories/in-memory/InMemoryResidentRepository";
import ResidentService from "../services/ResidentService";
import ResidentController from "../controllers/ResidentController";

const residentRepository = new InMemoryResidentRepository();
const residentService = new ResidentService(residentRepository);
const residentController = new ResidentController(residentService);

export { residentController, residentService };
