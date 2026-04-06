import InMemoryCondominiumRepository from "../repositories/in-memory/InMemoryCondominiumRepository";
import InMemoryCondominiumRulesRepository from "../repositories/in-memory/InMemoryCondominiumRulesRepository";
import CondominiumService from "../services/CondomiumService";
import CondominiumRulesService from "../services/CondominiumRulesService";
import CondominiumController from "../controllers/CondominiumController";
import CondominiumRulesController from "../controllers/CondominiumRulesController";

const condominiumRepository = new InMemoryCondominiumRepository();
const condominiumService = new CondominiumService(condominiumRepository);
const condominiumController = new CondominiumController(condominiumService);

const condominiumRulesRepository = new InMemoryCondominiumRulesRepository();
const condominiumRulesService = new CondominiumRulesService(condominiumRulesRepository);
const condominiumRulesController = new CondominiumRulesController(condominiumRulesService);

export { condominiumController, condominiumRulesController, condominiumService, condominiumRulesService, condominiumRulesRepository };