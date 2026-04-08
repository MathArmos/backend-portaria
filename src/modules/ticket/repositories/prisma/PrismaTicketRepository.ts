import { PrismaClient } from '@prisma/client';
import { Ticket, CreateTicketRepositoryDTO, TicketStatus, UpdateTicketDTO } from '../../models/Ticket';
import { ITicketRepository } from '../ITicketRepository';

export class PrismaTicketRepository implements ITicketRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateTicketRepositoryDTO): Promise<Ticket> {

        return this.prisma.ticket.create({ data });
    }

    async update(id: string, data: UpdateTicketDTO): Promise<Ticket> {

        return this.prisma.ticket.update({
            where: { id },
            data,
        });
    }

    async findById(id: string): Promise<Ticket | null> {

        return this.prisma.ticket.findUnique({ where: { id } });
    }

    async findAll(tenantId: string): Promise<Ticket[]> {

        return this.prisma.ticket.findMany({ where: { tenantId } });
    }

    async findByStatus(tenantId: string, status: TicketStatus): Promise<Ticket[]> {

        return this.prisma.ticket.findMany({ where: { tenantId, status } });
    }

    async findByResidentId(tenantId: string, residentId: string): Promise<Ticket[]> {

        return this.prisma.ticket.findMany({ where: { tenantId, residentId } });
    }
}
