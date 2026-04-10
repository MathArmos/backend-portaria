import InMemoryTicketRepository from "../repositories/in-memory/InMemoryTicketRepository";
import TicketService from "../services/TicketService";
import TicketController from "../controllers/TicketController";

const ticketRepository = new InMemoryTicketRepository();
const ticketService = new TicketService(ticketRepository);
const ticketController = new TicketController(ticketService);

export { ticketController, ticketService };
