import InMemoryOperatorRepository from "../repositories/in-memory/InMemoryOperatorRepository";
import OperatorService from "../services/OperatorService";
import OperatorController from "../controllers/OperatorController";

const operatorRepository = new InMemoryOperatorRepository();
const operatorService = new OperatorService(operatorRepository);
const operatorController = new OperatorController(operatorService);

export { operatorController, operatorRepository };
