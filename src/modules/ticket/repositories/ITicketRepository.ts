import { CreateTicketRepositoryDTO, Ticket, TicketStatus, UpdateTicketDTO } from "../models/Ticket";

export interface ITicketRepository {
    create(data: CreateTicketRepositoryDTO): Promise<Ticket>;
    update(id: string, data: UpdateTicketDTO): Promise<Ticket>;
    findById(id: string): Promise<Ticket | null>;
    findAll(tenantId: string): Promise<Ticket[]>;
    findByStatus(tenantId: string, status: TicketStatus): Promise<Ticket[]>;
    findByResidentId(tenantId: string, residentId: string): Promise<Ticket[]>;
}
