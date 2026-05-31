import { Request, Response } from "express";
import { createEscalationSchema, createReviewSchema } from "./schemas/EscalationSchema";
import EscalationService from "../services/EscalationService";
import { EscalationStatus } from "../models/Escalation";
import { AuthenticatedRequest } from "../../../middlewares/authenticate";
import logger from "../../../lib/logger";
import { ErrorHandler } from "../../../lib/errors/ErrorHandler";

class EscalationController {

    constructor(private service: EscalationService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createEscalationSchema.validate(req.body, { abortEarly: false, stripUnknown: false });
            const escalation = await this.service.create({ ...validated, tenantId });

            return res.status(201).json(escalation);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            logger.warn({ event: 'escalation_unexpected_error', message: err.message }, 'Unexpected error in EscalationController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const escalation = await this.service.findById(id, tenantId);

            return res.status(200).json(escalation);
        } catch (err: any) {

            if (err.message === 'Escalation not found') {
                logger.warn({ event: 'escalation_idor_miss', escalationId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId });
                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'escalation_unexpected_error', message: err.message }, 'Unexpected error in EscalationController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const { status } = req.query as { status?: EscalationStatus };
            const escalations = await this.service.findAll(tenantId, status);

            return res.status(200).json(escalations);
        } catch (err: any) {

            logger.warn({ event: 'escalation_unexpected_error', message: err.message }, 'Unexpected error in EscalationController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findByResidentId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { residentId } = req.params as { residentId: string };
            const { tenantId } = req as AuthenticatedRequest;
            const escalations = await this.service.findByResidentId(residentId, tenantId);

            return res.status(200).json(escalations);
        } catch (err: any) {

            logger.warn({ event: 'escalation_unexpected_error', message: err.message }, 'Unexpected error in EscalationController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    activate = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const escalation = await this.service.activate(id, tenantId);

            return res.status(200).json(escalation);
        } catch (err: any) {

            if (err.message === 'Escalation not found') {
                logger.warn({ event: 'escalation_idor_miss', escalationId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId });
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Only PENDING escalations can be activated') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'escalation_unexpected_error', message: err.message }, 'Unexpected error in EscalationController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    resolve = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const escalation = await this.service.resolve(id, tenantId);

            return res.status(200).json(escalation);
        } catch (err: any) {

            if (err.message === 'Escalation not found') {
                logger.warn({ event: 'escalation_idor_miss', escalationId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId });
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'RESOLVED or EXPIRED escalations cannot be resolved again') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'escalation_unexpected_error', message: err.message }, 'Unexpected error in EscalationController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    expire = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const escalation = await this.service.expire(id, tenantId);

            return res.status(200).json(escalation);
        } catch (err: any) {

            if (err.message === 'Escalation not found') {
                logger.warn({ event: 'escalation_idor_miss', escalationId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId });
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'RESOLVED or already EXPIRED escalations cannot be expired') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'escalation_unexpected_error', message: err.message }, 'Unexpected error in EscalationController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    addReview = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id: escalationId } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const data = await createReviewSchema.validate(
                { ...req.body, escalationId },
                { abortEarly: false, stripUnknown: false }
            );
            const review = await this.service.addReview(data, tenantId);

            return res.status(201).json(review);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Rating must be between 1 and 5') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Escalation not found') {
                logger.warn({ event: 'escalation_idor_miss', escalationId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId });
                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'escalation_unexpected_error', message: err.message }, 'Unexpected error in EscalationController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findReviewByEscalationId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const review = await this.service.findReviewByEscalationId(id, tenantId);

            return res.status(200).json(review);
        } catch (err: any) {

            if (err.message === 'Escalation not found') {
                logger.warn({ event: 'escalation_idor_miss', escalationId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId });
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Review not found') {
                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'escalation_unexpected_error', message: err.message }, 'Unexpected error in EscalationController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }
}

export default EscalationController;
