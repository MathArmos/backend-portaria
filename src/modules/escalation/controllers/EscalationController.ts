import { Request, Response } from "express";
import { createEscalationSchema, createReviewSchema } from "./schemas/EscalationSchema";
import EscalationService from "../services/EscalationService";
import { EscalationStatus } from "../models/Escalation";
import { AuthenticatedRequest } from "../../../middlewares/authenticate";

class EscalationController {

    constructor(private service: EscalationService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createEscalationSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
            const escalation = await this.service.create({ ...validated, tenantId });

            return res.status(201).json(escalation);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const escalation = await this.service.findById(id);

            return res.status(200).json(escalation);
        } catch (err: any) {

            if (err.message === 'Escalation not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const { status } = req.query as { status?: EscalationStatus };
            const escalations = await this.service.findAll(tenantId, status);

            return res.status(200).json(escalations);
        } catch (err: any) {

            return res.status(500).json({ message: err.message });
        }
    }

    findByResidentId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { residentId } = req.params as { residentId: string };
            const escalations = await this.service.findByResidentId(residentId);

            return res.status(200).json(escalations);
        } catch (err: any) {

            return res.status(500).json({ message: err.message });
        }
    }

    activate = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const escalation = await this.service.activate(id);

            return res.status(200).json(escalation);
        } catch (err: any) {

            if (err.message === 'Escalation not found') {
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Only PENDING escalations can be activated') {
                return res.status(409).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    resolve = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const escalation = await this.service.resolve(id);

            return res.status(200).json(escalation);
        } catch (err: any) {

            if (err.message === 'Escalation not found') {
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'RESOLVED or EXPIRED escalations cannot be resolved again') {
                return res.status(409).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    expire = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const escalation = await this.service.expire(id);

            return res.status(200).json(escalation);
        } catch (err: any) {

            if (err.message === 'Escalation not found') {
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'RESOLVED or already EXPIRED escalations cannot be expired') {
                return res.status(409).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    addReview = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id: escalationId } = req.params as { id: string };
            const data = await createReviewSchema.validate(
                { ...req.body, escalationId },
                { abortEarly: false, stripUnknown: true }
            );
            const review = await this.service.addReview(data);

            return res.status(201).json(review);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Rating must be between 1 and 5') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Escalation not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findReviewByEscalationId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const review = await this.service.findReviewByEscalationId(id);

            return res.status(200).json(review);
        } catch (err: any) {

            if (err.message === 'Review not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }
}

export default EscalationController;
