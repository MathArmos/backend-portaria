import InMemoryAccessRequestRepository from "../repositories/in-memory/InMemoryAccessRequestRepository";
import AccessRequestService from "../services/AcessRequestService";
import AccessRequestController from "../controllers/AcessRequestController";

const accessRequestRepository = new InMemoryAccessRequestRepository();
const accessRequestService = new AccessRequestService(accessRequestRepository);
const accessRequestController = new AccessRequestController(accessRequestService);

export { accessRequestController };
