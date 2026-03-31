import { Request, Response } from "express";
import { createAcessRequestSchema, updateAcessRequestSchema } from "./schemas/AcessRequestSchema";
import AcessRequestService from "../services/AcessRequestService";
import { AcessRequestStatus } from "../models/AccessRequest";

class AcessRequestController {

    constructor(private service: AcessRequestService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const data = await createAcessRequestSchema.validate(req.body, { abortEarly: false, stripUnknown: true });

            const acessRequest = await this.service.create({
                ...data,
                scheduledAt: new Date(data.scheduledAt),
                scheduledEndAt: data.scheduledEndAt ? new Date(data.scheduledEndAt) : undefined,
            });

            return res.status(201).json(acessRequest);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'guests cannot be empty' || err.message === 'scheduledEndAt is required for SERVICE_PROVIDER') {
                return res.status(400).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params;
            const acessRequest = await this.service.findById(id);

            return res.status(200).json(acessRequest);
        } catch (err: any) {

            if (err.message === 'AccessRequest not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findByResidentId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { residentId } = req.params;
            const acessRequests = await this.service.findByResidentId(residentId);

            return res.status(200).json(acessRequests);
        } catch (err: any) {

            return res.status(500).json({ message: err.message });
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId, status } = req.query as { tenantId: string; status?: AcessRequestStatus };
            const acessRequests = await this.service.findAll(tenantId, status);

            return res.status(200).json(acessRequests);
        } catch (err: any) {

            return res.status(500).json({ message: err.message });
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params;
            const data = await updateAcessRequestSchema.validate(req.body, { abortEarly: false, stripUnknown: true });

            const acessRequest = await this.service.update(id, {
                ...data,
                scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : undefined,
                scheduledEndAt: data.scheduledEndAt ? new Date(data.scheduledEndAt) : undefined,
            });

            return res.status(200).json(acessRequest);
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

            const { id } = req.params;
            const acessRequest = await this.service.cancel(id);

            return res.status(200).json(acessRequest);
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

export default AcessRequestController;
