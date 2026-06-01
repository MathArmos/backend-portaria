import { Request, Response } from "express";
import { createCondominiumSchema, updateCondominiumSchema } from "./schemas/CondominiumSchema";
import CondominiumService, { UpdateCondominiumRequestDTO } from "../services/CondomiumService";
import { CreateCondominiumDTO } from "../models/Condominium";
import { AuthenticatedRequest } from "../../../middlewares/authenticate";
import logger from "../../../lib/logger";
import { ErrorHandler } from "../../../lib/errors/ErrorHandler";

class CondominiumController {

    constructor(private service: CondominiumService) { }

    create = async (req: Request, res: Response): Promise<Response> => {

        try {

            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createCondominiumSchema.validate(req.body, { abortEarly: false, stripUnknown: false });
            const data = { ...validated, tenantId } as CreateCondominiumDTO;
            const condominium = await this.service.create(data);

            return res.status(201).json(condominium);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Condominium already exists') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'condominium_unexpected_error', message: err.message }, 'Unexpected error in CondominiumController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const condominium = await this.service.findById(id, tenantId);

            return res.status(200).json(condominium);

        } catch (err: any) {

            if (err.message === 'Condominium not found') {
                logger.warn({ event: 'condominium_idor_miss', condominiumId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Condominium not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'condominium_unexpected_error', message: err.message }, 'Unexpected error in CondominiumController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const data = await updateCondominiumSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as UpdateCondominiumRequestDTO;
            const condominium = await this.service.update(id, tenantId, data);

            return res.status(200).json(condominium);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Condominium not found') {
                logger.warn({ event: 'condominium_idor_miss', condominiumId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Condominium not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'condominium_unexpected_error', message: err.message }, 'Unexpected error in CondominiumController');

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

            if (err.message === 'Condominium not found') {
                logger.warn({ event: 'condominium_idor_miss', condominiumId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Condominium not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'condominium_unexpected_error', message: err.message }, 'Unexpected error in CondominiumController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const condominiums = await this.service.findAll(tenantId);

            return res.status(200).json(condominiums);

        } catch (err: any) {

            logger.warn({ event: 'condominium_unexpected_error', message: err.message }, 'Unexpected error in CondominiumController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

}

export default CondominiumController;
