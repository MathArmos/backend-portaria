import InMemoryAccessRequestRepository from "../repositories/in-memory/InMemoryAccessRequestRepository";
import AcessRequestService from "../services/AcessRequestService";
import AcessRequestController from "../controllers/AcessRequestController";

const acessRequestRepository = new InMemoryAccessRequestRepository();
const acessRequestService = new AcessRequestService(acessRequestRepository);
const acessRequestController = new AcessRequestController(acessRequestService);

export { acessRequestController };
