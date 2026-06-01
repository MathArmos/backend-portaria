import { Request, Response } from "express";
import { createAccessRequestSchema, updateAccessRequestSchema } from "./schemas/AcessRequestSchema";
import AccessRequestService from "../services/AcessRequestService";
import { AccessRequestStatus, CreateAccessRequestDTO, UpdateAccessRequestDTO } from "../models/AccessRequest";
import { AuthenticatedRequest } from "../../../middlewares/authenticate";
import { AppError } from "../../../lib/errors/AppError";
import { ErrorHandler } from "../../../lib/errors/ErrorHandler";
import logger from "../../../lib/logger";

class AccessRequestController {

    constructor(private service: AccessRequestService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createAccessRequestSchema.validate(req.body, { abortEarly: false, stripUnknown: false });

            const accessRequest = await this.service.create({
                ...validated,
                tenantId,
                scheduledAt: new Date(validated.scheduledAt as string),
                scheduledEndAt: validated.scheduledEndAt ? new Date(validated.scheduledEndAt) : undefined,
            } as CreateAccessRequestDTO);

            return res.status(201).json(accessRequest);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'guests cannot be empty' || err.message === 'scheduledEndAt is required for SERVICE_PROVIDER') {
                return res.status(400).json({ message: err.message });
            }

            logger.warn({ event: 'access_request_unexpected_error', message: err.message }, 'Unexpected error in AccessRequestController.create');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const accessRequest = await this.service.findById(tenantId, id);

            return res.status(200).json(accessRequest);
        } catch (err: any) {

            if (err.message === 'AccessRequest not found') {
                logger.warn({ event: 'access_request_idor_miss', accessRequestId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'AccessRequest not found for tenant');
                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'access_request_unexpected_error', message: err.message }, 'Unexpected error in AccessRequestController.findById');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    findByResidentId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { residentId } = req.params as { residentId: string };
            const { tenantId } = req as AuthenticatedRequest;
            const accessRequests = await this.service.findByResidentId(tenantId, residentId);

            return res.status(200).json(accessRequests);
        } catch (err: any) {

            logger.warn({ event: 'access_request_unexpected_error', message: err.message }, 'Unexpected error in AccessRequestController.findByResidentId');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const { status } = req.query as { status?: AccessRequestStatus };
            const accessRequests = await this.service.findAll(tenantId, status);

            return res.status(200).json(accessRequests);
        } catch (err: any) {

            logger.warn({ event: 'access_request_unexpected_error', message: err.message }, 'Unexpected error in AccessRequestController.findAll');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const data = await updateAccessRequestSchema.validate(req.body, { abortEarly: false, stripUnknown: false });

            const accessRequest = await this.service.update(tenantId, id, {
                ...data,
                scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : undefined,
                scheduledEndAt: data.scheduledEndAt ? new Date(data.scheduledEndAt) : undefined,
            } as UpdateAccessRequestDTO);

            return res.status(200).json(accessRequest);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'AccessRequest not found') {
                logger.warn({ event: 'access_request_idor_miss', accessRequestId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'AccessRequest not found for tenant');
                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'access_request_unexpected_error', message: err.message }, 'Unexpected error in AccessRequestController.update');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    cancel = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const accessRequest = await this.service.cancel(tenantId, id);

            return res.status(200).json(accessRequest);
        } catch (err: any) {

            if (err.message === 'AccessRequest not found') {
                logger.warn({ event: 'access_request_idor_miss', accessRequestId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'AccessRequest not found for tenant');
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Only PENDING access requests can be cancelled') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'access_request_unexpected_error', message: err.message }, 'Unexpected error in AccessRequestController.cancel');
            ErrorHandler.handle(err, res);
            return res;
        }
    }
}

export default AccessRequestController;
