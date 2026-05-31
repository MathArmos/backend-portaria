import { Request, Response } from "express";
import { createAccessRequestSchema, updateAccessRequestSchema } from "./schemas/AcessRequestSchema";
import AccessRequestService from "../services/AcessRequestService";
import { AccessRequestStatus, CreateAccessRequestDTO, UpdateAccessRequestDTO } from "../models/AccessRequest";
import { AuthenticatedRequest } from "../../../middlewares/authenticate";
import { AppError } from "../../../lib/errors/AppError";
import { ErrorHandler } from "../../../lib/errors/ErrorHandler";

class AccessRequestController {

    constructor(private service: AccessRequestService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createAccessRequestSchema.validate(req.body, { abortEarly: false, stripUnknown: true });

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

            if (err instanceof AppError) {
                ErrorHandler.handle(err, res);
                return res;
            }

            return res.status(500).json({ message: err.message });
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
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findByResidentId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { residentId } = req.params as { residentId: string };
            const { tenantId } = req as AuthenticatedRequest;
            const accessRequests = await this.service.findByResidentId(tenantId, residentId);

            return res.status(200).json(accessRequests);
        } catch (err: any) {

            return res.status(500).json({ message: err.message });
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const { status } = req.query as { status?: AccessRequestStatus };
            const accessRequests = await this.service.findAll(tenantId, status);

            return res.status(200).json(accessRequests);
        } catch (err: any) {

            return res.status(500).json({ message: err.message });
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const data = await updateAccessRequestSchema.validate(req.body, { abortEarly: false, stripUnknown: true });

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
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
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
                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Only PENDING access requests can be cancelled') {
                return res.status(409).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }
}

export default AccessRequestController;
