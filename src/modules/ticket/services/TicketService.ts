import { CreateTicketDTO, Ticket, TicketStatus, UpdateTicketDTO } from "../models/Ticket";
import { ITicketRepository } from "../repositories/ITicketRepository";

class TicketService {

    constructor(private repository: ITicketRepository) { }

    async create(data: CreateTicketDTO): Promise<Ticket> {

        if (!data.description || data.description.trim().length === 0) {
            throw new Error("description cannot be empty");
        }

        return this.repository.create({ ...data, status: 'OPEN' });
    }

    async findById(id: string): Promise<Ticket> {

        const ticket = await this.repository.findById(id);

        if (!ticket) {
            throw new Error("Ticket not found");
        }

        return ticket;
    }

    async findAll(tenantId: string, status?: TicketStatus): Promise<Ticket[]> {

        if (status) {
            return this.repository.findByStatus(tenantId, status);
        }

        return this.repository.findAll(tenantId);
    }

    async findByResidentId(tenantId: string, residentId: string): Promise<Ticket[]> {

        return this.repository.findByResidentId(tenantId, residentId);
    }

    async update(id: string, data: UpdateTicketDTO): Promise<Ticket> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error("Ticket not found");
        }

        return this.repository.update(id, data);
    }

    async markInProgress(id: string): Promise<Ticket> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error("Ticket not found");
        }

        if (existing.status !== 'OPEN') {
            throw new Error("Only OPEN tickets can be marked as in progress");
        }

        return this.repository.update(id, { status: 'IN_PROGRESS' });
    }

    async resolve(id: string, resolution: string): Promise<Ticket> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error("Ticket not found");
        }

        if (existing.status === 'CANCELLED') {
            throw new Error("Cancelled tickets cannot be resolved");
        }

        return this.repository.update(id, {
            status: 'RESOLVED',
            resolution,
            resolvedAt: new Date(),
        });
    }

    async cancel(id: string): Promise<Ticket> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error("Ticket not found");
        }

        if (existing.status !== 'OPEN' && existing.status !== 'IN_PROGRESS') {
            throw new Error("Only OPEN or IN_PROGRESS tickets can be cancelled");
        }

        return this.repository.update(id, { status: 'CANCELLED' });
    }
}

export default TicketService;
