import { Request, Response } from "express";
import { createTicketSchema, resolveTicketSchema } from "./schemas/TicketSchema";
import TicketService from "../services/TicketService";
import { TicketStatus, CreateTicketDTO } from "../models/Ticket";
import { AuthenticatedRequest } from "../../../middlewares/authenticate";

class TicketController {

    constructor(private service: TicketService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createTicketSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
            const data = { ...validated, tenantId } as CreateTicketDTO;
            const ticket = await this.service.create(data);

            return res.status(201).json(ticket);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'description cannot be empty') {
                return res.status(400).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const ticket = await this.service.findById(id);

            return res.status(200).json(ticket);
        } catch (err: any) {

            if (err.message === 'Ticket not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const { status } = req.query as { status?: TicketStatus };
            const tickets = await this.service.findAll(tenantId, status);

            return res.status(200).json(tickets);
        } catch (err: any) {

            return res.status(500).json({ message: err.message });
        }
    }

    findByResidentId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { residentId } = req.params as { residentId: string };
            const { tenantId } = req as AuthenticatedRequest;
            const tickets = await this.service.findByResidentId(tenantId, residentId);

            return res.status(200).json(tickets);
        } catch (err: any) {

            return res.status(500).json({ message: err.message });
        }
    }

    markInProgress = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const ticket = await this.service.markInProgress(id);

            return res.status(200).json(ticket);
        } catch (err: any) {

            if (err.message === 'Ticket not found') {
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Only OPEN tickets can be marked as in progress') {
                return res.status(409).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    resolve = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const data = await resolveTicketSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
            const ticket = await this.service.resolve(id, data.resolution as string);

            return res.status(200).json(ticket);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Ticket not found') {
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Cancelled tickets cannot be resolved') {
                return res.status(409).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    cancel = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const ticket = await this.service.cancel(id);

            return res.status(200).json(ticket);
        } catch (err: any) {

            if (err.message === 'Ticket not found') {
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Only OPEN or IN_PROGRESS tickets can be cancelled') {
                return res.status(409).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }
}

export default TicketController;
