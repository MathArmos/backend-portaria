import { Request, Response } from "express";
import { createResidentSchema, updateResidentSchema } from "./schemas/residentSchemas";
import ResidentService from "../services/ResidentService";
import { CreateResidentDTO, UpdateResidentDTO } from "../models/Resident";
import { AuthenticatedRequest } from "../../../middlewares/authenticate";
import logger from "../../../lib/logger";
import { ErrorHandler } from "../../../lib/errors/ErrorHandler";

class ResidentController {

    constructor(private service: ResidentService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createResidentSchema.validate(req.body, { abortEarly: false, stripUnknown: false });
            const data = { ...validated, tenantId } as CreateResidentDTO;
            const resident = await this.service.create(data);

            return res.status(201).json(resident);

        } catch (err: any) {
            if (err.name === "ValidationError") {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === "Phone already exists") {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'resident_unexpected_error', message: err.message }, 'Unexpected error in ResidentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const resident = await this.service.findById(id, tenantId);

            return res.status(200).json(resident);

        } catch (err: any) {
            if (err.message === "Resident not found") {
                logger.warn({ event: 'resident_idor_miss', residentId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Resident not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'resident_unexpected_error', message: err.message }, 'Unexpected error in ResidentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findByCondominiumId = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { tenantId } = req as AuthenticatedRequest;
            const { condominiumId } = req.params as { condominiumId: string };
            const residents = await this.service.findByCondominiumId(tenantId, condominiumId);

            return res.status(200).json(residents);

        } catch (err: any) {
            logger.warn({ event: 'resident_unexpected_error', message: err.message }, 'Unexpected error in ResidentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findByPhone = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { phone } = req.params as { phone: string };
            const { tenantId } = req as AuthenticatedRequest;
            const resident = await this.service.findByPhone(tenantId, phone);

            if (!resident) {
                return res.status(404).json({ message: "Resident not found" });
            }

            return res.status(200).json(resident);

        } catch (err: any) {
            logger.warn({ event: 'resident_unexpected_error', message: err.message }, 'Unexpected error in ResidentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const data = await updateResidentSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as UpdateResidentDTO;
            const resident = await this.service.update(id, tenantId, data);

            return res.status(200).json(resident);

        } catch (err: any) {
            if (err.name === "ValidationError") {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === "Resident not found") {
                logger.warn({ event: 'resident_idor_miss', residentId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Resident not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            if (err.message === "Phone already exists") {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'resident_unexpected_error', message: err.message }, 'Unexpected error in ResidentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    delete = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            await this.service.delete(id, tenantId);

            return res.status(204).send();

        } catch (err: any) {
            if (err.message === "Resident not found") {
                logger.warn({ event: 'resident_idor_miss', residentId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Resident not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'resident_unexpected_error', message: err.message }, 'Unexpected error in ResidentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }
}

export default ResidentController;
