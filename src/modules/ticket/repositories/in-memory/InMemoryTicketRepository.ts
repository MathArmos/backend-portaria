import { CreateTicketRepositoryDTO, Ticket, TicketStatus, UpdateTicketDTO } from "../../models/Ticket";
import { ITicketRepository } from "../ITicketRepository";

class InMemoryTicketRepository implements ITicketRepository {

    public storage: Ticket[] = [];

    async create(data: CreateTicketRepositoryDTO): Promise<Ticket> {

        const now = new Date();

        const ticket: Ticket = {
            id: crypto.randomUUID(),
            tenantId: data.tenantId,
            condominiumId: data.condominiumId,
            residentId: data.residentId,
            sessionId: data.sessionId,
            type: data.type,
            description: data.description,
            status: data.status,
            openedAt: now,
            createdAt: now,
            updatedAt: now,
        };

        this.storage.push(ticket);

        return ticket;
    }

    async update(id: string, data: UpdateTicketDTO): Promise<Ticket> {

        const index = this.storage.findIndex((t) => t.id === id);

        const updated: Ticket = {
            ...this.storage[index],
            ...data,
            updatedAt: new Date(),
        };

        this.storage[index] = updated;

        return updated;
    }

    async findById(id: string): Promise<Ticket | null> {

        const ticket = this.storage.find((t) => t.id === id);

        return ticket ?? null;
    }

    async findAll(tenantId: string): Promise<Ticket[]> {

        return this.storage.filter((t) => t.tenantId === tenantId);
    }

    async findByStatus(tenantId: string, status: TicketStatus): Promise<Ticket[]> {

        return this.storage.filter((t) => t.tenantId === tenantId && t.status === status);
    }

    async findByResidentId(tenantId: string, residentId: string): Promise<Ticket[]> {

        return this.storage.filter((t) => t.tenantId === tenantId && t.residentId === residentId);
    }
}

export default InMemoryTicketRepository;
